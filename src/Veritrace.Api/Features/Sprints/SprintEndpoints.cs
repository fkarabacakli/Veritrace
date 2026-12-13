using Microsoft.EntityFrameworkCore;
using Veritrace.Api.Common;
using Veritrace.Api.Common.Auth;
using Veritrace.Api.Domain;

namespace Veritrace.Api.Features.Sprints;

public record SprintInput(string? Name, string? Goal, DateOnly? StartDate, DateOnly? EndDate, SprintState? State);

public class SprintEndpoints : IEndpoint
{
    static IResult ClosedSprint() => Results.Problem(statusCode: 409, title: "This sprint is completed and read-only. Reopen it to change it.");

    public void Map(IEndpointRouteBuilder app)
    {
        app.MapGet("/api/projects/{projectId:guid}/sprints", async (AppDbContext db, Guid projectId) =>
        {
            var sprints = await db.Sprints.Where(s => s.ProjectId == projectId)
                .Include(s => s.Requirements).ThenInclude(r => r.TestCases).ThenInclude(t => t.Steps)
                .Include(s => s.Requirements).ThenInclude(r => r.TestCases).ThenInclude(t => t.Runs).ThenInclude(r => r.Results)
                .AsSplitQuery().OrderBy(s => s.StartDate).ThenBy(s => s.Name).ToListAsync();
            return sprints.Select(s => new
            {
                s.Id, s.Name, s.Goal, s.StartDate, s.EndDate, s.State,
                Summary = StatusRules.ForSprint(s.Requirements.Select(StatusRules.ForRequirement))
            });
        }).Require(Resource.Project, Perm.Read, "projectId");

        app.MapPost("/api/projects/{projectId:guid}/sprints", async (AppDbContext db, Guid projectId, SprintInput input) =>
        {
            if (string.IsNullOrWhiteSpace(input.Name)) return Support.Invalid("name", "Name is required.");
            if (!await db.Projects.AnyAsync(p => p.Id == projectId)) return Results.NotFound();
            var s = new Sprint { ProjectId = projectId, Name = input.Name.Trim(), Goal = input.Goal?.Trim() ?? "", StartDate = input.StartDate, EndDate = input.EndDate };
            db.Sprints.Add(s);
            await db.SaveChangesAsync();
            return Results.Created($"/api/sprints/{s.Id}", new { s.Id, s.Name, s.State });
        }).Require(Resource.Project, Perm.ManageSprints, "projectId");

        app.MapPut("/api/sprints/{id:guid}", async (AppDbContext db, Guid id, SprintInput input) =>
        {
            if (string.IsNullOrWhiteSpace(input.Name)) return Support.Invalid("name", "Name is required.");
            var s = await db.Sprints.FindAsync(id);
            if (s is null) return Results.NotFound();
            var name = input.Name.Trim();
            var goal = input.Goal?.Trim() ?? "";
            // A completed sprint is read-only; the only allowed change is reopening it.
            if (s.State == SprintState.Completed
                && (name != s.Name || goal != s.Goal || input.StartDate != s.StartDate || input.EndDate != s.EndDate))
                return ClosedSprint();
            s.Name = name;
            s.Goal = goal;
            s.StartDate = input.StartDate;
            s.EndDate = input.EndDate;
            if (input.State is { } st) s.State = st;
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).Require(Resource.Sprint, Perm.ManageSprints);

        // A requirement may only join a sprint of its own project.
        app.MapPost("/api/sprints/{id:guid}/requirements/{requirementId:guid}", async (AppDbContext db, Guid id, Guid requirementId) =>
        {
            var s = await db.Sprints.FindAsync(id);
            var r = await db.Requirements.Include(r => r.Epic).FirstOrDefaultAsync(r => r.Id == requirementId);
            if (s is null || r is null) return Results.NotFound();
            if (s.State == SprintState.Completed) return ClosedSprint();
            // A requirement of another project looks the same as a missing one (no existence leak).
            if (r.Epic!.ProjectId != s.ProjectId) return Results.NotFound();
            r.SprintId = s.Id;
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).Require(Resource.Sprint, Perm.ManageSprints);

        app.MapDelete("/api/sprints/{id:guid}/requirements/{requirementId:guid}", async (AppDbContext db, Guid id, Guid requirementId) =>
        {
            var r = await db.Requirements.FirstOrDefaultAsync(r => r.Id == requirementId && r.SprintId == id);
            if (r is null) return Results.NotFound();
            if (await db.Sprints.AnyAsync(s => s.Id == id && s.State == SprintState.Completed)) return ClosedSprint();
            r.SprintId = null;
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).Require(Resource.Sprint, Perm.ManageSprints);

        // Board: live status, derived from the latest results every time it is read.
        app.MapGet("/api/sprints/{id:guid}/board", async (AppDbContext db, Guid id) =>
        {
            var s = await db.Sprints.FindAsync(id);
            if (s is null) return Results.NotFound();
            var reqs = await db.Requirements.Include(r => r.Epic).Where(r => r.SprintId == id).WithTestGraph().ToListAsync();
            var dtos = reqs.Select(r => r.ToDto()).ToList();
            return Results.Ok(new
            {
                Sprint = new { s.Id, s.Name, s.Goal, s.State, s.StartDate, s.EndDate },
                Summary = StatusRules.ForSprint(dtos.Select(d => d.Status)),
                Requirements = dtos
            });
        }).Require(Resource.Sprint, Perm.Read);
    }
}
