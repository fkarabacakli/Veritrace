using Microsoft.EntityFrameworkCore;
using Veritrace.Api.Common;
using Veritrace.Api.Common.Auth;
using Veritrace.Api.Domain;

namespace Veritrace.Api.Features.Projects;

public record ProjectInput(string? Name, string? Description);
public record ProjectDto(Guid Id, string Name, string Description, bool IsArchived, DateTime CreatedAt, int EpicCount, int RequirementCount, Role Role);

public class ProjectEndpoints : IEndpoint
{
    public void Map(IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/projects");

        // Only projects the caller is a member of.
        g.MapGet("", async (AppDbContext db, HttpContext http, bool? includeArchived) =>
        {
            var userId = http.User.Id();
            return await db.ProjectMembers.Where(m => m.UserId == userId)
                .Join(db.Projects, m => m.ProjectId, p => p.Id, (m, p) => new { m.Role, p })
                .Where(x => includeArchived == true || !x.p.IsArchived)
                .OrderByDescending(x => x.p.CreatedAt)
                .Select(x => new ProjectDto(x.p.Id, x.p.Name, x.p.Description, x.p.IsArchived, x.p.CreatedAt,
                    x.p.Epics.Count, x.p.Epics.SelectMany(e => e.Requirements).Count(), x.Role))
                .ToListAsync();
        });

        g.MapGet("{id:guid}", async (AppDbContext db, HttpContext http, Guid id) =>
        {
            var userId = http.User.Id();
            var dto = await db.ProjectMembers.Where(m => m.UserId == userId && m.ProjectId == id)
                .Join(db.Projects, m => m.ProjectId, p => p.Id, (m, p) => new { m.Role, p })
                .Select(x => new ProjectDto(x.p.Id, x.p.Name, x.p.Description, x.p.IsArchived, x.p.CreatedAt,
                    x.p.Epics.Count, x.p.Epics.SelectMany(e => e.Requirements).Count(), x.Role))
                .FirstOrDefaultAsync();
            return dto is null ? Results.NotFound() : Results.Ok(dto);
        });

        // The creator becomes the project's manager.
        g.MapPost("", async (AppDbContext db, HttpContext http, ProjectInput input) =>
        {
            if (string.IsNullOrWhiteSpace(input.Name)) return Support.Invalid("name", "Name is required.");
            var p = new Project { Name = input.Name.Trim(), Description = input.Description?.Trim() ?? "" };
            db.Projects.Add(p);
            db.ProjectMembers.Add(new ProjectMember { ProjectId = p.Id, UserId = http.User.Id()!.Value, Role = Role.Manager });
            await db.SaveChangesAsync();
            return Results.Created($"/api/projects/{p.Id}", new ProjectDto(p.Id, p.Name, p.Description, p.IsArchived, p.CreatedAt, 0, 0, Role.Manager));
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
        }).Require(Resource.Project, Perm.ManageProject);

        g.MapPost("{id:guid}/archive", (AppDbContext db, Guid id) => SetArchived(db, id, true))
            .Require(Resource.Project, Perm.ManageProject);
        g.MapPost("{id:guid}/unarchive", (AppDbContext db, Guid id) => SetArchived(db, id, false))
            .Require(Resource.Project, Perm.ManageProject, allowWhenArchived: true);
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
