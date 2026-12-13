using Microsoft.EntityFrameworkCore;
using Veritrace.Api.Common;
using Veritrace.Api.Domain;

namespace Veritrace.Api.Features.Projects;

public record ProjectInput(string? Name, string? Description);
public record ProjectDto(Guid Id, string Name, string Description, bool IsArchived, DateTime CreatedAt, int EpicCount, int RequirementCount);

public class ProjectEndpoints : IEndpoint
{
    public void Map(IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/projects");

        g.MapGet("", async (AppDbContext db, bool? includeArchived) =>
            await db.Projects
                .Where(p => includeArchived == true || !p.IsArchived)
                .OrderByDescending(p => p.CreatedAt)
                .Select(p => new ProjectDto(p.Id, p.Name, p.Description, p.IsArchived, p.CreatedAt,
                    p.Epics.Count, p.Epics.SelectMany(e => e.Requirements).Count()))
                .ToListAsync());

        g.MapGet("{id:guid}", async (AppDbContext db, Guid id) =>
            await db.Projects.Where(p => p.Id == id)
                .Select(p => new ProjectDto(p.Id, p.Name, p.Description, p.IsArchived, p.CreatedAt,
                    p.Epics.Count, p.Epics.SelectMany(e => e.Requirements).Count()))
                .FirstOrDefaultAsync() is { } dto ? Results.Ok(dto) : Results.NotFound());

        g.MapPost("", async (AppDbContext db, ProjectInput input) =>
        {
            if (string.IsNullOrWhiteSpace(input.Name)) return Support.Invalid("name", "Name is required.");
            var p = new Project { Name = input.Name.Trim(), Description = input.Description?.Trim() ?? "" };
            db.Projects.Add(p);
            await db.SaveChangesAsync();
            return Results.Created($"/api/projects/{p.Id}", new ProjectDto(p.Id, p.Name, p.Description, p.IsArchived, p.CreatedAt, 0, 0));
        });

        g.MapPut("{id:guid}", async (AppDbContext db, Guid id, ProjectInput input) =>
        {
            if (string.IsNullOrWhiteSpace(input.Name)) return Support.Invalid("name", "Name is required.");
            var p = await db.Projects.FindAsync(id);
            if (p is null) return Results.NotFound();
            p.Name = input.Name.Trim();
            p.Description = input.Description?.Trim() ?? "";
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        g.MapPost("{id:guid}/archive", (AppDbContext db, Guid id) => SetArchived(db, id, true));
        g.MapPost("{id:guid}/unarchive", (AppDbContext db, Guid id) => SetArchived(db, id, false));
    }

    static async Task<IResult> SetArchived(AppDbContext db, Guid id, bool archived)
    {
        var p = await db.Projects.FindAsync(id);
        if (p is null) return Results.NotFound();
        p.IsArchived = archived;
        await db.SaveChangesAsync();
        return Results.NoContent();
    }
}
