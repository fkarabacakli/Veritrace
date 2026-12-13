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

builder.Services.AddEndpoints();

var app = builder.Build();
app.MapEndpoints();
app.Run();

public partial class Program;
