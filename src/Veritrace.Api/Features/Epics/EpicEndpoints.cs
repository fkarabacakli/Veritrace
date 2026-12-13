using Microsoft.EntityFrameworkCore;
using Veritrace.Api.Common;
using Veritrace.Api.Common.Auth;
using Veritrace.Api.Domain;

namespace Veritrace.Api.Features.Epics;

public record EpicInput(string? Name, string? Description, Priority? Priority);
public record EpicDto(Guid Id, Guid ProjectId, string Name, string Description, Priority Priority, int RequirementCount);

public class EpicEndpoints : IEndpoint
{
    public void Map(IEndpointRouteBuilder app)
    {
        app.MapGet("/api/projects/{projectId:guid}/epics", async (AppDbContext db, Guid projectId) =>
            await db.Epics.Where(e => e.ProjectId == projectId).OrderBy(e => e.Name)
                .Select(e => new EpicDto(e.Id, e.ProjectId, e.Name, e.Description, e.Priority, e.Requirements.Count))
                .ToListAsync())
            .Require(Resource.Project, Perm.Read, "projectId");

        app.MapPost("/api/projects/{projectId:guid}/epics", async (AppDbContext db, Guid projectId, EpicInput input) =>
        {
            if (string.IsNullOrWhiteSpace(input.Name)) return Support.Invalid("name", "Name is required.");
            if (!await db.Projects.AnyAsync(p => p.Id == projectId)) return Results.NotFound();
            var e = new Epic { ProjectId = projectId, Name = input.Name.Trim(), Description = input.Description?.Trim() ?? "", Priority = input.Priority ?? Priority.Medium };
            db.Epics.Add(e);
            await db.SaveChangesAsync();
            return Results.Created($"/api/epics/{e.Id}", new EpicDto(e.Id, e.ProjectId, e.Name, e.Description, e.Priority, 0));
        }).Require(Resource.Project, Perm.ManageEpics, "projectId");

        app.MapPut("/api/epics/{id:guid}", async (AppDbContext db, Guid id, EpicInput input) =>
        {
            if (string.IsNullOrWhiteSpace(input.Name)) return Support.Invalid("name", "Name is required.");
            var e = await db.Epics.FindAsync(id);
            if (e is null) return Results.NotFound();
            e.Name = input.Name.Trim();
            e.Description = input.Description?.Trim() ?? "";
            if (input.Priority is { } p) e.Priority = p;
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).Require(Resource.Epic, Perm.ManageEpics);

        app.MapDelete("/api/epics/{id:guid}", async (AppDbContext db, Guid id) =>
        {
            var n = await db.Epics.Where(e => e.Id == id).ExecuteDeleteAsync();
            return n == 0 ? Results.NotFound() : Results.NoContent();
        }).Require(Resource.Epic, Perm.ManageEpics);
    }
}
