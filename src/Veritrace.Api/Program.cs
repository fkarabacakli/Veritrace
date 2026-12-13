using System.Security.Cryptography;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Veritrace.Api.Common;
using Veritrace.Api.Common.Auth;

var builder = WebApplication.CreateBuilder(args);

// Platform: listen on PORT (default 8080).
builder.WebHost.UseUrls($"http://+:{Environment.GetEnvironmentVariable("PORT") ?? "8080"}");
builder.Host.ConfigureHostOptions(o => o.ShutdownTimeout = TimeSpan.FromSeconds(20));

// Config only from env vars. No secrets in source.
var databaseUrl = Environment.GetEnvironmentVariable("DATABASE_URL");
if (!string.IsNullOrWhiteSpace(databaseUrl))
    builder.Services.AddDbContext<AppDbContext>(o => o.UseNpgsql(ConnectionStrings.FromDatabaseUrl(databaseUrl)));

// JWT signing secret. Without JWT_SECRET a random one is used, so every restart signs everyone out.
var jwtSecret = Environment.GetEnvironmentVariable("JWT_SECRET");
if (string.IsNullOrWhiteSpace(jwtSecret))
{
    jwtSecret = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));
    Console.WriteLine("WARN: JWT_SECRET is not set; using a random secret. Sessions end on restart.");
}
var tokens = new TokenService(jwtSecret);
builder.Services.AddSingleton(tokens);

// The JWT lives in an HttpOnly cookie (not readable by page scripts). Authorization header also works.
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
{
    o.MapInboundClaims = false;
    o.TokenValidationParameters = tokens.Parameters;
    o.Events = new JwtBearerEvents
    {
        OnMessageReceived = ctx =>
        {
            if (ctx.Request.Cookies.TryGetValue(TokenService.CookieName, out var t)) ctx.Token = t;
            return Task.CompletedTask;
        },
    };
});
builder.Services.AddAuthorization(o =>
    o.FallbackPolicy = new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());

// Sign-in and register attempts per minute and IP (AUTH_RATE_LIMIT overrides the default of 20).
var authLimit = int.TryParse(Environment.GetEnvironmentVariable("AUTH_RATE_LIMIT"), out var n) && n > 0 ? n : 20;
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("auth", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = authLimit, Window = TimeSpan.FromMinutes(1) }));
});

// Behind the platform's TLS proxy: trust X-Forwarded-* so cookies get the Secure flag.
builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    o.KnownIPNetworks.Clear();
    o.KnownProxies.Clear();
});

builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.Converters.Add(new System.Text.Json.Serialization.JsonStringEnumConverter()));
builder.Services.AddSingleton(new Veritrace.Api.Features.Auth.DemoOptions(!string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("DEMO_PASSWORD"))));
builder.Services.AddEndpoints();

var app = builder.Build();

if (!string.IsNullOrWhiteSpace(databaseUrl))
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    // Applies pending migrations (creates the schema on an empty database).
    db.Database.Migrate();

    // Optional demo users and data, only when DEMO_PASSWORD is set.
    var demoPassword = Environment.GetEnvironmentVariable("DEMO_PASSWORD");
    if (!string.IsNullOrWhiteSpace(demoPassword)) await DemoSeed.RunAsync(db, demoPassword);
}

app.UseForwardedHeaders();
app.UseRateLimiter();
// index.html must always be revalidated (it names the hashed assets); hashed assets never change.
var staticOptions = new StaticFileOptions
{
    OnPrepareResponse = ctx =>
    {
        var hashed = ctx.Context.Request.Path.StartsWithSegments("/assets");
        ctx.Context.Response.Headers.CacheControl = hashed ? "public, max-age=31536000, immutable" : "no-cache";
    },
};
app.UseDefaultFiles();
app.UseStaticFiles(staticOptions);
app.UseAuthentication();
app.UseAuthorization();
app.MapEndpoints();

// Unknown API paths are 404, every other path is the React app (client-side routing).
app.Map("/api/{**rest}", () => Results.NotFound()).AllowAnonymous();
app.MapFallbackToFile("index.html", staticOptions).AllowAnonymous();
app.Run();

public partial class Program;
