using Microsoft.EntityFrameworkCore;
using Veritrace.Api.Common;

namespace Veritrace.Api.Features.Health;

public class HealthEndpoints : IEndpoint
{
    public void Map(IEndpointRouteBuilder app)
    {
        // Liveness: process is up. Registered before any auth.
        app.MapGet("/healthz", () => Results.Ok(new { status = "ok" })).AllowAnonymous();

        // Readiness: DB reachable (when configured).
        app.MapGet("/readyz", async (IServiceProvider sp, CancellationToken ct) =>
        {
            var db = sp.GetService<AppDbContext>();
            if (db is null) return Results.Ok(new { status = "ready", db = "not configured" });
            return await db.Database.CanConnectAsync(ct)
                ? Results.Ok(new { status = "ready", db = "ok" })
                : Results.Json(new { status = "not ready", db = "down" }, statusCode: 503);
        }).AllowAnonymous();
    }
}
