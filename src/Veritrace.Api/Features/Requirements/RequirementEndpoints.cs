using Microsoft.EntityFrameworkCore;
using Veritrace.Api.Common;
using Veritrace.Api.Common.Auth;
using Veritrace.Api.Domain;

namespace Veritrace.Api.Features.Requirements;

public record RequirementInput(string? Title, string? Description, string? AcceptanceCriteria, Priority? Priority);

public class RequirementEndpoints : IEndpoint
{
    public void Map(IEndpointRouteBuilder app)
    {
        // Filter by epic, sprint, priority, text and derived status.
        app.MapGet("/api/projects/{projectId:guid}/requirements", async (AppDbContext db, Guid projectId,
            Guid? epicId, Guid? sprintId, Priority? priority, RequirementStatus? status, string? q) =>
        {
            var query = db.Requirements.Include(r => r.Epic).Where(r => r.Epic!.ProjectId == projectId);
            if (epicId is { } e) query = query.Where(r => r.EpicId == e);
            if (sprintId is { } s) query = query.Where(r => r.SprintId == s);
            if (priority is { } p) query = query.Where(r => r.Priority == p);
            if (!string.IsNullOrWhiteSpace(q))
            {
                // "REQ-12", "req12" or "12" also find the requirement by its key.
                var key = System.Text.RegularExpressions.Regex.Match(q.Trim(), @"^(?:req-?)?(\d{1,9})$", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                var number = key.Success ? int.Parse(key.Groups[1].Value) : -1;
                query = query.Where(r => r.Number == number || EF.Functions.ILike(r.Title, $"%{q.Trim()}%"));
            }

            var list = await query.WithTestGraph().OrderBy(r => r.Number).ToListAsync();
            var dtos = list.Select(r => r.ToDto());
            if (status is { } st) dtos = dtos.Where(d => d.Status == st);
            return dtos.ToList();
        }).Require(Resource.Project, Perm.Read, "projectId");

        app.MapGet("/api/requirements/{id:guid}", async (AppDbContext db, Guid id) =>
            await db.Requirements.Include(r => r.Epic).Where(r => r.Id == id).WithTestGraph().FirstOrDefaultAsync()
                is { } r ? Results.Ok(new
                {
                    Requirement = r.ToDto(),
                    Tests = r.TestCases.OrderBy(t => t.Number).Select(t => new { t.Id, t.Number, t.Title, Status = StatusRules.ForTestCase(t), StepCount = t.Steps.Count })
                }) : Results.NotFound())
            .Require(Resource.Requirement, Perm.Read);

        app.MapPost("/api/epics/{epicId:guid}/requirements", async (AppDbContext db, Guid epicId, RequirementInput input) =>
        {
            if (string.IsNullOrWhiteSpace(input.Title)) return Support.Invalid("title", "Title is required.");
            var epic = await db.Epics.FirstOrDefaultAsync(e => e.Id == epicId);
            if (epic is null) return Results.NotFound();
            var r = new Requirement
            {
                EpicId = epicId, Number = await Sequences.NextRequirement(db, epic.ProjectId), Title = input.Title.Trim(), Description = input.Description?.Trim() ?? "",
                AcceptanceCriteria = input.AcceptanceCriteria?.Trim() ?? "", Priority = input.Priority ?? Priority.Medium
            };
            db.Requirements.Add(r);
            await db.SaveChangesAsync();
            r.Epic = epic;
            return Results.Created($"/api/requirements/{r.Id}", r.ToDto());
        }).Require(Resource.Epic, Perm.WriteRequirements, "epicId");

        app.MapPut("/api/requirements/{id:guid}", async (AppDbContext db, Guid id, RequirementInput input) =>
        {
            if (string.IsNullOrWhiteSpace(input.Title)) return Support.Invalid("title", "Title is required.");
            var r = await db.Requirements.FindAsync(id);
            if (r is null) return Results.NotFound();
            r.Title = input.Title.Trim();
            r.Description = input.Description?.Trim() ?? "";
            r.AcceptanceCriteria = input.AcceptanceCriteria?.Trim() ?? "";
            if (input.Priority is { } p) r.Priority = p;
            r.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).Require(Resource.Requirement, Perm.WriteRequirements);

        app.MapDelete("/api/requirements/{id:guid}", async (AppDbContext db, Guid id) =>
            await db.Requirements.Where(r => r.Id == id).ExecuteDeleteAsync() == 0 ? Results.NotFound() : Results.NoContent())
            .Require(Resource.Requirement, Perm.WriteRequirements);
    }
}
