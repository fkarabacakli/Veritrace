using Microsoft.EntityFrameworkCore;
using Veritrace.Api.Common;

var builder = WebApplication.CreateBuilder(args);

// Platform: listen on PORT (default 8080).
builder.WebHost.UseUrls($"http://+:{Environment.GetEnvironmentVariable("PORT") ?? "8080"}");
builder.Host.ConfigureHostOptions(o => o.ShutdownTimeout = TimeSpan.FromSeconds(20));

// Config only from env vars. No secrets in source.
var databaseUrl = Environment.GetEnvironmentVariable("DATABASE_URL");
if (!string.IsNullOrWhiteSpace(databaseUrl))
    builder.Services.AddDbContext<AppDbContext>(o => o.UseNpgsql(ConnectionStrings.FromDatabaseUrl(databaseUrl)));

builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.Converters.Add(new System.Text.Json.Serialization.JsonStringEnumConverter()));
builder.Services.AddEndpoints();

var app = builder.Build();

if (!string.IsNullOrWhiteSpace(databaseUrl))
{
    using var scope = app.Services.CreateScope();
    scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.EnsureCreated();
}

app.UseDefaultFiles();
app.UseStaticFiles();
app.MapEndpoints();

// Unknown API paths are 404, every other path is the React app (client-side routing).
app.Map("/api/{**rest}", () => Results.NotFound());
app.MapFallbackToFile("index.html");
app.Run();

public partial class Program;
