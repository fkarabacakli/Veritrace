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
            if (!string.IsNullOrWhiteSpace(q)) query = query.Where(r => EF.Functions.ILike(r.Title, $"%{q.Trim()}%"));

            var list = await query.WithTestGraph().OrderBy(r => r.Epic!.Name).ThenBy(r => r.Title).ToListAsync();
            var dtos = list.Select(r => r.ToDto());
            if (status is { } st) dtos = dtos.Where(d => d.Status == st);
            return dtos.ToList();
        }).Require(Resource.Project, Perm.Read, "projectId");

        app.MapGet("/api/requirements/{id:guid}", async (AppDbContext db, Guid id) =>
            await db.Requirements.Include(r => r.Epic).Where(r => r.Id == id).WithTestGraph().FirstOrDefaultAsync()
                is { } r ? Results.Ok(new
                {
                    Requirement = r.ToDto(),
                    Tests = r.TestCases.Select(t => new { t.Id, t.Title, Status = StatusRules.ForTestCase(t), StepCount = t.Steps.Count })
                }) : Results.NotFound())
            .Require(Resource.Requirement, Perm.Read);

        app.MapPost("/api/epics/{epicId:guid}/requirements", async (AppDbContext db, Guid epicId, RequirementInput input) =>
        {
            if (string.IsNullOrWhiteSpace(input.Title)) return Support.Invalid("title", "Title is required.");
            if (!await db.Epics.AnyAsync(e => e.Id == epicId)) return Results.NotFound();
            var r = new Requirement
            {
                EpicId = epicId, Title = input.Title.Trim(), Description = input.Description?.Trim() ?? "",
                AcceptanceCriteria = input.AcceptanceCriteria?.Trim() ?? "", Priority = input.Priority ?? Priority.Medium
            };
            db.Requirements.Add(r);
            await db.SaveChangesAsync();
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
