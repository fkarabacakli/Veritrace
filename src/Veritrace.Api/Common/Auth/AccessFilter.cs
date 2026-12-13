using Microsoft.EntityFrameworkCore;
using Veritrace.Api.Domain;

namespace Veritrace.Api.Common.Auth;

public enum Resource { Project, Epic, Requirement, TestCase, Sprint }

public static class AccessFilter
{
    /// <summary>
    /// Checks the caller's role in the project that owns the route resource.
    /// Not a member (or unknown id): 404, so project existence does not leak. Role too weak: 403.
    /// Writes to an archived project: 409.
    /// </summary>
    public static RouteHandlerBuilder Require(this RouteHandlerBuilder builder, Resource resource, Perm perm, string routeKey = "id", bool allowWhenArchived = false) =>
        builder.AddEndpointFilter(async (ctx, next) =>
        {
            var http = ctx.HttpContext;
            var userId = http.User.Id();
            if (userId is null) return Results.Unauthorized();
            if (!Guid.TryParse(http.GetRouteValue(routeKey)?.ToString(), out var id)) return Results.NotFound();

            var db = http.RequestServices.GetRequiredService<AppDbContext>();
            var ct = http.RequestAborted;
            Guid? projectId = resource switch
            {
                Resource.Project => id,
                Resource.Epic => await db.Epics.Where(e => e.Id == id).Select(e => (Guid?)e.ProjectId).FirstOrDefaultAsync(ct),
                Resource.Requirement => await db.Requirements.Where(r => r.Id == id).Select(r => (Guid?)r.Epic!.ProjectId).FirstOrDefaultAsync(ct),
                Resource.TestCase => await db.TestCases
                    .Where(t => t.Id == id)
                    .Select(t => (Guid?)db.Requirements.Where(r => r.Id == t.RequirementId).Select(r => r.Epic!.ProjectId).FirstOrDefault())
                    .FirstOrDefaultAsync(ct),
                Resource.Sprint => await db.Sprints.Where(s => s.Id == id).Select(s => (Guid?)s.ProjectId).FirstOrDefaultAsync(ct),
                _ => null,
            };
            if (projectId is null) return Results.NotFound();

            var role = await db.ProjectMembers
                .Where(m => m.ProjectId == projectId && m.UserId == userId)
                .Select(m => (Role?)m.Role).FirstOrDefaultAsync(ct);
            if (role is null) return Results.NotFound();
            if (!Permissions.Allows(role.Value, perm))
                return Results.Problem(statusCode: 403, title: "Your role cannot do this.");

            // An archived project is read-only; only restoring it is allowed.
            if (perm != Perm.Read && !allowWhenArchived
                && await db.Projects.AnyAsync(p => p.Id == projectId && p.IsArchived, ct))
                return Results.Problem(statusCode: 409, title: "This project is archived. Restore it to make changes.");

            return await next(ctx);
        });
}
