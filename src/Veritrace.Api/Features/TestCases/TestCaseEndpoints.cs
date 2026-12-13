using Microsoft.EntityFrameworkCore;
using Veritrace.Api.Common;
using Veritrace.Api.Common.Auth;
using Veritrace.Api.Domain;

namespace Veritrace.Api.Features.TestCases;

public record StepInput(Guid? Id, string? Action, string? Expected);
public record TestCaseInput(string? Title, string? Description, List<StepInput>? Steps);

public class TestCaseEndpoints : IEndpoint
{
    public void Map(IEndpointRouteBuilder app)
    {
        app.MapGet("/api/requirements/{requirementId:guid}/tests", async (AppDbContext db, Guid requirementId) =>
            (await db.TestCases.Where(t => t.RequirementId == requirementId)
                .Include(t => t.Steps).Include(t => t.Runs).ThenInclude(r => r.Results).AsSplitQuery().ToListAsync())
            .Select(t => new { t.Id, t.Title, Status = StatusRules.ForTestCase(t), StepCount = t.Steps.Count }))
            .Require(Resource.Requirement, Perm.Read, "requirementId");

        app.MapGet("/api/tests/{id:guid}", async (AppDbContext db, Guid id) =>
        {
            var t = await db.TestCases.Include(t => t.Steps).Include(t => t.Runs).ThenInclude(r => r.Results)
                .AsSplitQuery().FirstOrDefaultAsync(t => t.Id == id);
            return t is null ? Results.NotFound() : Results.Ok(new
            {
                t.Id, t.RequirementId, t.Title, t.Description, Status = StatusRules.ForTestCase(t),
                Steps = t.Steps.OrderBy(s => s.Order).Select(s => new { s.Id, s.Order, s.Action, s.Expected })
            });
        }).Require(Resource.TestCase, Perm.Read);

        app.MapPost("/api/requirements/{requirementId:guid}/tests", async (AppDbContext db, Guid requirementId, TestCaseInput input) =>
        {
            if (string.IsNullOrWhiteSpace(input.Title)) return Support.Invalid("title", "Title is required.");
            if (!await db.Requirements.AnyAsync(r => r.Id == requirementId)) return Results.NotFound();
            var t = new TestCase { RequirementId = requirementId, Title = input.Title.Trim(), Description = input.Description?.Trim() ?? "" };
            ApplySteps(db, t, input.Steps);
            db.TestCases.Add(t);
            await db.SaveChangesAsync();
            return Results.Created($"/api/tests/{t.Id}", new { t.Id, t.Title });
        }).Require(Resource.Requirement, Perm.WriteTests, "requirementId");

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

        app.MapPost("/api/tests/{id:guid}/copy", async (AppDbContext db, Guid id) =>
        {
            var src = await db.TestCases.Include(t => t.Steps).FirstOrDefaultAsync(t => t.Id == id);
            if (src is null) return Results.NotFound();
            var copy = new TestCase { RequirementId = src.RequirementId, Title = $"{src.Title} (copy)", Description = src.Description };
            foreach (var s in src.Steps.OrderBy(s => s.Order))
                copy.Steps.Add(new TestStep { Order = s.Order, Action = s.Action, Expected = s.Expected });
            db.TestCases.Add(copy);
            await db.SaveChangesAsync();
            return Results.Created($"/api/tests/{copy.Id}", new { copy.Id, copy.Title });
        }).Require(Resource.TestCase, Perm.WriteTests);

        app.MapDelete("/api/tests/{id:guid}", async (AppDbContext db, Guid id) =>
            await db.TestCases.Where(t => t.Id == id).ExecuteDeleteAsync() == 0 ? Results.NotFound() : Results.NoContent())
            .Require(Resource.TestCase, Perm.WriteTests);
    }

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
                t.Steps.Add(new TestStep { Order = order, Action = s.Action!.Trim(), Expected = s.Expected?.Trim() ?? "" });
            else { existing.Order = order; existing.Action = s.Action!.Trim(); existing.Expected = s.Expected?.Trim() ?? ""; }
            order++;
        }
    }
}
