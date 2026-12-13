using Microsoft.EntityFrameworkCore;
using Veritrace.Api.Common;
using Veritrace.Api.Common.Auth;
using Veritrace.Api.Domain;

namespace Veritrace.Api.Features.TestCases;

public record StepInput(Guid? Id, string? Action, string? Expected);
public record TestCaseInput(string? Title, string? Description, List<StepInput>? Steps, List<Guid>? RequirementIds);

public class TestCaseEndpoints : IEndpoint
{
    public void Map(IEndpointRouteBuilder app)
    {
        // All tests of a project, with the requirements each one covers.
        app.MapGet("/api/projects/{projectId:guid}/tests", async (AppDbContext db, Guid projectId) =>
            (await db.TestCases.Where(t => t.ProjectId == projectId)
                .Include(t => t.Steps).Include(t => t.Runs).ThenInclude(r => r.Results).Include(t => t.Requirements)
                .AsSplitQuery().OrderBy(t => t.Number).ToListAsync())
            .Select(Summary))
            .Require(Resource.Project, Perm.Read, "projectId");

        // Tests that cover one requirement.
        app.MapGet("/api/requirements/{requirementId:guid}/tests", async (AppDbContext db, Guid requirementId) =>
            (await db.TestCases.Where(t => t.Requirements.Any(r => r.Id == requirementId))
                .Include(t => t.Steps).Include(t => t.Runs).ThenInclude(r => r.Results).Include(t => t.Requirements)
                .AsSplitQuery().OrderBy(t => t.Number).ToListAsync())
            .Select(Summary))
            .Require(Resource.Requirement, Perm.Read, "requirementId");

        app.MapGet("/api/tests/{id:guid}", async (AppDbContext db, Guid id) =>
        {
            var t = await db.TestCases.Include(t => t.Steps).Include(t => t.Requirements)
                .Include(t => t.Runs).ThenInclude(r => r.Results).AsSplitQuery().FirstOrDefaultAsync(t => t.Id == id);
            return t is null ? Results.NotFound() : Results.Ok(new
            {
                t.Id, t.Number, t.ProjectId, t.Title, t.Description, Status = StatusRules.ForTestCase(t),
                Requirements = t.Requirements.OrderBy(r => r.Number).Select(r => new { r.Id, r.Number, r.Title }),
                Steps = t.Steps.OrderBy(s => s.Order).Select(s => new { s.Id, s.Order, s.Action, s.Expected })
            });
        }).Require(Resource.TestCase, Perm.Read);

        // Create from a requirement: the new test covers it right away.
        app.MapPost("/api/requirements/{requirementId:guid}/tests", async (AppDbContext db, Guid requirementId, TestCaseInput input) =>
        {
            if (string.IsNullOrWhiteSpace(input.Title)) return Support.Invalid("title", "Title is required.");
            var req = await db.Requirements.Include(r => r.Epic).FirstOrDefaultAsync(r => r.Id == requirementId);
            if (req is null) return Results.NotFound();
            var t = new TestCase { ProjectId = req.Epic!.ProjectId, Number = await Sequences.NextTest(db, req.Epic!.ProjectId), Title = input.Title.Trim(), Description = input.Description?.Trim() ?? "" };
            t.Requirements.Add(req);
            ApplySteps(db, t, input.Steps);
            db.TestCases.Add(t);
            await db.SaveChangesAsync();
            return Results.Created($"/api/tests/{t.Id}", new { t.Id, t.Number, t.Title });
        }).Require(Resource.Requirement, Perm.WriteTests, "requirementId");

        // Create inside a project, optionally covering requirements of that project.
        app.MapPost("/api/projects/{projectId:guid}/tests", async (AppDbContext db, Guid projectId, TestCaseInput input) =>
        {
            if (string.IsNullOrWhiteSpace(input.Title)) return Support.Invalid("title", "Title is required.");
            var t = new TestCase { ProjectId = projectId, Number = await Sequences.NextTest(db, projectId), Title = input.Title.Trim(), Description = input.Description?.Trim() ?? "" };
            if (input.RequirementIds is { Count: > 0 } ids)
            {
                var reqs = await db.Requirements.Where(r => ids.Contains(r.Id) && r.Epic!.ProjectId == projectId).ToListAsync();
                if (reqs.Count != ids.Distinct().Count()) return Support.Invalid("requirementIds", "Unknown requirement.");
                t.Requirements.AddRange(reqs);
            }
            ApplySteps(db, t, input.Steps);
            db.TestCases.Add(t);
            await db.SaveChangesAsync();
            return Results.Created($"/api/tests/{t.Id}", new { t.Id, t.Number, t.Title });
        }).Require(Resource.Project, Perm.WriteTests, "projectId");

        // Steps keep their ids when the client sends them, so past results stay attached.
        app.MapPut("/api/tests/{id:guid}", async (AppDbContext db, Guid id, TestCaseInput input) =>
        {
            if (string.IsNullOrWhiteSpace(input.Title)) return Support.Invalid("title", "Title is required.");
            var t = await db.TestCases.Include(t => t.Steps).FirstOrDefaultAsync(t => t.Id == id);
            if (t is null) return Results.NotFound();
            t.Title = input.Title.Trim();
            t.Description = input.Description?.Trim() ?? "";
            if (input.Steps is not null) ApplySteps(db, t, input.Steps);
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).Require(Resource.TestCase, Perm.WriteTests);

        // Link / unlink a requirement. Both must be in the same project.
        app.MapPost("/api/tests/{id:guid}/requirements/{requirementId:guid}", async (AppDbContext db, Guid id, Guid requirementId) =>
        {
            var t = await db.TestCases.Include(t => t.Requirements).FirstOrDefaultAsync(t => t.Id == id);
            var r = await db.Requirements.Include(r => r.Epic).FirstOrDefaultAsync(r => r.Id == requirementId);
            if (t is null || r is null) return Results.NotFound();
            // A requirement of another project looks the same as a missing one (no existence leak).
            if (r.Epic!.ProjectId != t.ProjectId) return Results.NotFound();
            if (t.Requirements.All(x => x.Id != r.Id)) { t.Requirements.Add(r); await db.SaveChangesAsync(); }
            return Results.NoContent();
        }).Require(Resource.TestCase, Perm.WriteTests);

        app.MapDelete("/api/tests/{id:guid}/requirements/{requirementId:guid}", async (AppDbContext db, Guid id, Guid requirementId) =>
        {
            var t = await db.TestCases.Include(t => t.Requirements).FirstOrDefaultAsync(t => t.Id == id);
            if (t is null) return Results.NotFound();
            var r = t.Requirements.FirstOrDefault(x => x.Id == requirementId);
            if (r is null) return Results.NotFound();
            t.Requirements.Remove(r);
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).Require(Resource.TestCase, Perm.WriteTests);

        // The copy has the same steps and covers the same requirements, but no run history.
        app.MapPost("/api/tests/{id:guid}/copy", async (AppDbContext db, Guid id) =>
        {
            var src = await db.TestCases.Include(t => t.Steps).Include(t => t.Requirements).FirstOrDefaultAsync(t => t.Id == id);
            if (src is null) return Results.NotFound();
            var copy = new TestCase { ProjectId = src.ProjectId, Number = await Sequences.NextTest(db, src.ProjectId), Title = $"{src.Title} (copy)", Description = src.Description };
            copy.Requirements.AddRange(src.Requirements);
            foreach (var s in src.Steps.OrderBy(s => s.Order))
                copy.Steps.Add(new TestStep { Order = s.Order, Action = s.Action, Expected = s.Expected });
            db.TestCases.Add(copy);
            await db.SaveChangesAsync();
            return Results.Created($"/api/tests/{copy.Id}", new { copy.Id, copy.Number, copy.Title });
        }).Require(Resource.TestCase, Perm.WriteTests);

        app.MapDelete("/api/tests/{id:guid}", async (AppDbContext db, Guid id) =>
            await db.TestCases.Where(t => t.Id == id).ExecuteDeleteAsync() == 0 ? Results.NotFound() : Results.NoContent())
            .Require(Resource.TestCase, Perm.WriteTests);
    }

    static object Summary(TestCase t) => new
    {
        t.Id, t.Number, t.Title, Status = StatusRules.ForTestCase(t), StepCount = t.Steps.Count,
        Requirements = t.Requirements.OrderBy(r => r.Number).Select(r => new { r.Id, r.Number, r.Title }),
    };

    static void ApplySteps(AppDbContext db, TestCase t, List<StepInput>? steps)
    {
        if (steps is null) return;
        var keep = steps.Where(s => s.Id is not null).Select(s => s.Id!.Value).ToHashSet();
        foreach (var old in t.Steps.Where(s => !keep.Contains(s.Id)).ToList())
        {
            t.Steps.Remove(old);
            if (db.Entry(old).State != EntityState.Detached) db.TestSteps.Remove(old);
        }
        var order = 1;
        foreach (var s in steps.Where(s => !string.IsNullOrWhiteSpace(s.Action)))
        {
            var existing = s.Id is { } sid ? t.Steps.FirstOrDefault(x => x.Id == sid) : null;
            if (existing is null)
            {
                // New ids are preset, so EF would treat a step added to a tracked test as existing (UPDATE, 0 rows).
                // Marking it Added explicitly makes it an INSERT.
                var step = new TestStep { TestCaseId = t.Id, Order = order, Action = s.Action!.Trim(), Expected = s.Expected?.Trim() ?? "" };
                if (db.Entry(t).State == EntityState.Detached) t.Steps.Add(step);
                else db.TestSteps.Add(step);
            }
            else { existing.Order = order; existing.Action = s.Action!.Trim(); existing.Expected = s.Expected?.Trim() ?? ""; }
            order++;
        }
    }
}
