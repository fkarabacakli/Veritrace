using System.Net.Mail;
using Microsoft.EntityFrameworkCore;
using Veritrace.Api.Common;
using Veritrace.Api.Common.Auth;
using Veritrace.Api.Domain;

namespace Veritrace.Api.Features.Auth;

public record RegisterInput(string? Name, string? Email, string? Password);
public record LoginInput(string? Email, string? Password);
public record UserDto(Guid Id, string Name, string Email);
public record DemoLoginInput(string? Email);

/// <summary>Demo mode, decided once at start-up from DEMO_PASSWORD.</summary>
public record DemoOptions(bool Enabled);
public record DemoAccount(string Role, string Email, string Description);

public class AuthEndpoints : IEndpoint
{
    public void Map(IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/auth");

        g.MapPost("register", async (AppDbContext db, TokenService tokens, HttpContext http, RegisterInput input) =>
        {
            var name = input.Name?.Trim();
            var email = NormalizeEmail(input.Email);
            if (string.IsNullOrWhiteSpace(name)) return Support.Invalid("name", "Name is required.");
            if (email is null) return Support.Invalid("email", "Enter a valid email address.");
            if (input.Password is null || input.Password.Length < 8) return Support.Invalid("password", "Password must be at least 8 characters.");
            if (await db.Users.AnyAsync(u => u.Email == email)) return Support.Invalid("email", "This email is already registered.");

            var user = new User { Name = name, Email = email, PasswordHash = PasswordHasher.Hash(input.Password) };
            db.Users.Add(user);
            await db.SaveChangesAsync();
            SetCookie(http, tokens, user);
            return Results.Created("/api/auth/me", new UserDto(user.Id, user.Name, user.Email));
        }).AllowAnonymous().RequireRateLimiting("auth");

        g.MapPost("login", async (AppDbContext db, TokenService tokens, HttpContext http, LoginInput input) =>
        {
            var email = NormalizeEmail(input.Email);
            var user = email is null ? null : await db.Users.FirstOrDefaultAsync(u => u.Email == email);
            // Same message for unknown email and wrong password.
            if (user is null || input.Password is null || !PasswordHasher.Verify(input.Password, user.PasswordHash))
                return Results.Problem(statusCode: 401, title: "Invalid email or password.");
            SetCookie(http, tokens, user);
            return Results.Ok(new UserDto(user.Id, user.Name, user.Email));
        }).AllowAnonymous().RequireRateLimiting("auth");

        // One-click sign-in for the demo users. Only exists when demo data is enabled (DEMO_PASSWORD set).
        // No password travels to the browser: the server signs the session itself, and only for the three demo emails.
        g.MapGet("demo", async (AppDbContext db, DemoOptions demo) =>
        {
            if (!demo.Enabled || !await db.Users.AnyAsync(u => u.Email == DemoSeed.ManagerEmail)) return Results.Ok(new { enabled = false, accounts = Array.Empty<DemoAccount>() });
            return Results.Ok(new
            {
                enabled = true,
                accounts = new[]
                {
                    new DemoAccount("Manager", DemoSeed.ManagerEmail, "Creates epics and sprints, manages members"),
                    new DemoAccount("Analyst", DemoSeed.AnalystEmail, "Writes requirements and acceptance criteria"),
                    new DemoAccount("QA", DemoSeed.QaEmail, "Writes and runs test cases"),
                },
            });
        }).AllowAnonymous();

        g.MapPost("demo-login", async (AppDbContext db, TokenService tokens, HttpContext http, DemoOptions demo, DemoLoginInput input) =>
        {
            var email = input.Email?.Trim().ToLowerInvariant();
            if (!demo.Enabled || email is null || !DemoSeed.Emails.Contains(email)) return Results.NotFound();
            var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);
            if (user is null) return Results.NotFound();
            SetCookie(http, tokens, user);
            return Results.Ok(new UserDto(user.Id, user.Name, user.Email));
        }).AllowAnonymous().RequireRateLimiting("auth");

        g.MapPost("logout", (HttpContext http) =>
        {
            http.Response.Cookies.Delete(TokenService.CookieName);
            return Results.NoContent();
        }).AllowAnonymous();

        g.MapGet("me", async (AppDbContext db, HttpContext http) =>
        {
            var id = http.User.Id();
            var u = id is null ? null : await db.Users.Where(x => x.Id == id).Select(x => new UserDto(x.Id, x.Name, x.Email)).FirstOrDefaultAsync();
            return u is null ? Results.Unauthorized() : Results.Ok(u);
        });
    }

    static string? NormalizeEmail(string? raw)
    {
        var e = raw?.Trim().ToLowerInvariant();
        if (string.IsNullOrEmpty(e) || e.Length > 254) return null;
        return MailAddress.TryCreate(e, out var addr) && addr.Address == e && e.Contains('.', StringComparison.Ordinal) ? e : null;
    }

    static void SetCookie(HttpContext http, TokenService tokens, User user) =>
        http.Response.Cookies.Append(TokenService.CookieName, tokens.Create(user), new CookieOptions
        {
            HttpOnly = true,
            SameSite = SameSiteMode.Lax,
            Secure = http.Request.IsHttps,
            MaxAge = TokenService.Lifetime,
            Path = "/",
        });
}
