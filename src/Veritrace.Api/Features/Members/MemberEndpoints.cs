using Microsoft.EntityFrameworkCore;
using Veritrace.Api.Common;
using Veritrace.Api.Common.Auth;
using Veritrace.Api.Domain;

namespace Veritrace.Api.Features.Members;

public record MemberInput(string? Email, Role? Role);
public record RoleInput(Role? Role);
public record MemberDto(Guid UserId, string Name, string Email, Role Role);

public class MemberEndpoints : IEndpoint
{
    public void Map(IEndpointRouteBuilder app)
    {
        var path = "/api/projects/{projectId:guid}/members";

        app.MapGet(path, async (AppDbContext db, Guid projectId) =>
            await db.ProjectMembers.Where(m => m.ProjectId == projectId)
                .Join(db.Users, m => m.UserId, u => u.Id, (m, u) => new { u.Id, u.Name, u.Email, m.Role })
                .OrderBy(x => x.Name)
                .Select(x => new MemberDto(x.Id, x.Name, x.Email, x.Role))
                .ToListAsync())
            .Require(Resource.Project, Perm.Read, "projectId");

        app.MapPost(path, async (AppDbContext db, Guid projectId, MemberInput input) =>
        {
            var email = input.Email?.Trim().ToLowerInvariant();
            if (string.IsNullOrEmpty(email)) return Support.Invalid("email", "Email is required.");
            if (input.Role is null) return Support.Invalid("role", "Choose a role.");
            var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);
            if (user is null) return Support.Invalid("email", "No registered user with this email. Ask them to register first.");
            if (await db.ProjectMembers.AnyAsync(m => m.ProjectId == projectId && m.UserId == user.Id))
                return Support.Invalid("email", "This user is already a member.");
            db.ProjectMembers.Add(new ProjectMember { ProjectId = projectId, UserId = user.Id, Role = input.Role.Value });
            await db.SaveChangesAsync();
            return Results.Created($"{path.Replace("{projectId:guid}", projectId.ToString())}/{user.Id}", new MemberDto(user.Id, user.Name, user.Email, input.Role.Value));
        }).Require(Resource.Project, Perm.ManageMembers, "projectId");

        app.MapPut(path + "/{userId:guid}", async (AppDbContext db, Guid projectId, Guid userId, RoleInput input) =>
        {
            if (input.Role is null) return Support.Invalid("role", "Choose a role.");
            var m = await db.ProjectMembers.FirstOrDefaultAsync(x => x.ProjectId == projectId && x.UserId == userId);
            if (m is null) return Results.NotFound();
            if (m.Role == Role.Manager && input.Role != Role.Manager && await IsLastManager(db, projectId))
                return Support.Invalid("role", "A project needs at least one manager.");
            m.Role = input.Role.Value;
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).Require(Resource.Project, Perm.ManageMembers, "projectId");

        app.MapDelete(path + "/{userId:guid}", async (AppDbContext db, Guid projectId, Guid userId) =>
        {
            var m = await db.ProjectMembers.FirstOrDefaultAsync(x => x.ProjectId == projectId && x.UserId == userId);
            if (m is null) return Results.NotFound();
            if (m.Role == Role.Manager && await IsLastManager(db, projectId))
                return Support.Invalid("role", "A project needs at least one manager.");
            db.ProjectMembers.Remove(m);
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).Require(Resource.Project, Perm.ManageMembers, "projectId");
    }

    static async Task<bool> IsLastManager(AppDbContext db, Guid projectId) =>
        await db.ProjectMembers.CountAsync(x => x.ProjectId == projectId && x.Role == Role.Manager) <= 1;
}
