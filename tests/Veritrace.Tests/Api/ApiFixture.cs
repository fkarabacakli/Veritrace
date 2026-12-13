using System.Net;
using System.Text;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using Npgsql;
using Veritrace.Api.Common;

namespace Veritrace.Tests.Api;

/// <summary>Runs API tests only when TEST_DATABASE_URL points at a Postgres server (admin access: each run creates its own database).</summary>
public sealed class PostgresFactAttribute : FactAttribute
{
    public PostgresFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(ApiFixture.AdminUrl))
            Skip = "Set TEST_DATABASE_URL (for example postgres://postgres:pw@localhost:5432/postgres) to run the API tests.";
    }
}

[CollectionDefinition("api")]
public class ApiCollection : ICollectionFixture<ApiFixture>;

/// <summary>One real host (WebApplicationFactory) on a fresh database per fixture.</summary>
public sealed class ApiFixture : IAsyncLifetime
{
    public static string? AdminUrl => Environment.GetEnvironmentVariable("TEST_DATABASE_URL");
    readonly List<(WebApplicationFactory<Program> Factory, string Db)> hosts = [];
    public const string Secret = "test-secret-test-secret-test-secret-test-secret-123456";

    public WebApplicationFactory<Program> Factory { get; private set; } = null!;

    public Task InitializeAsync() => AdminUrl is null ? Task.CompletedTask : StartAsync(null).ContinueWith(t => Factory = t.Result);

    /// <summary>Starts another host on its own empty database, optionally with DEMO_PASSWORD.</summary>
    public async Task<WebApplicationFactory<Program>> StartAsync(string? demoPassword, int authLimit = 100000)
    {
        var db = "veritrace_test_" + Guid.NewGuid().ToString("N")[..12];
        var admin = new NpgsqlConnectionStringBuilder(ConnectionStrings.FromDatabaseUrl(AdminUrl!));
        await using (var conn = new NpgsqlConnection(admin.ConnectionString))
        {
            await conn.OpenAsync();
            await using var cmd = new NpgsqlCommand($"CREATE DATABASE \"{db}\"", conn);
            await cmd.ExecuteNonQueryAsync();
        }
        admin.Database = db;

        // Program reads these at start-up, so set them only while the host is built.
        var old = (Environment.GetEnvironmentVariable("DATABASE_URL"), Environment.GetEnvironmentVariable("JWT_SECRET"), Environment.GetEnvironmentVariable("DEMO_PASSWORD"), Environment.GetEnvironmentVariable("AUTH_RATE_LIMIT"));
        Environment.SetEnvironmentVariable("AUTH_RATE_LIMIT", authLimit.ToString());
        Environment.SetEnvironmentVariable("DATABASE_URL", admin.ConnectionString);
        Environment.SetEnvironmentVariable("JWT_SECRET", Secret);
        Environment.SetEnvironmentVariable("DEMO_PASSWORD", demoPassword);
        try
        {
            var factory = new WebApplicationFactory<Program>();
            _ = factory.Server; // build the host now, while the variables are set
            hosts.Add((factory, db));
            return factory;
        }
        finally
        {
            Environment.SetEnvironmentVariable("DATABASE_URL", old.Item1);
            Environment.SetEnvironmentVariable("JWT_SECRET", old.Item2);
            Environment.SetEnvironmentVariable("DEMO_PASSWORD", old.Item3);
            Environment.SetEnvironmentVariable("AUTH_RATE_LIMIT", old.Item4);
        }
    }

    public async Task DisposeAsync()
    {
        if (AdminUrl is null) return;
        NpgsqlConnection.ClearAllPools();
        var admin = new NpgsqlConnectionStringBuilder(ConnectionStrings.FromDatabaseUrl(AdminUrl));
        foreach (var (factory, db) in hosts)
        {
            await factory.DisposeAsync();
            NpgsqlConnection.ClearAllPools();
            await using var conn = new NpgsqlConnection(admin.ConnectionString);
            await conn.OpenAsync();
            await using var cmd = new NpgsqlCommand($"DROP DATABASE IF EXISTS \"{db}\" WITH (FORCE)", conn);
            await cmd.ExecuteNonQueryAsync();
        }
    }
}

/// <summary>A signed-in (or anonymous) caller with its own cookie jar.</summary>
public sealed class Caller(HttpClient http, string email)
{
    public string Email { get; } = email;

    public async Task<(HttpStatusCode Status, JsonNode? Body)> Send(HttpMethod method, string path, object? body = null)
    {
        var req = new HttpRequestMessage(method, "/api" + path);
        if (body is not null) req.Content = new StringContent(System.Text.Json.JsonSerializer.Serialize(body), Encoding.UTF8, "application/json");
        var res = await http.SendAsync(req);
        var text = await res.Content.ReadAsStringAsync();
        return (res.StatusCode, string.IsNullOrWhiteSpace(text) ? null : JsonNode.Parse(text));
    }

    public Task<(HttpStatusCode Status, JsonNode? Body)> Get(string path) => Send(HttpMethod.Get, path);
    public Task<(HttpStatusCode Status, JsonNode? Body)> Post(string path, object? body = null) => Send(HttpMethod.Post, path, body);
    public Task<(HttpStatusCode Status, JsonNode? Body)> Put(string path, object? body = null) => Send(HttpMethod.Put, path, body);
    public Task<(HttpStatusCode Status, JsonNode? Body)> Delete(string path) => Send(HttpMethod.Delete, path);

    /// <summary>POST that must succeed; returns the new id.</summary>
    public async Task<string> Create(string path, object body)
    {
        var (status, json) = await Post(path, body);
        Assert.True(status == HttpStatusCode.Created, $"POST {path} -> {(int)status} {json}");
        return json!["id"]!.GetValue<string>();
    }

    public async Task Ok(HttpMethod method, string path, object? body = null)
    {
        var (status, json) = await Send(method, path, body);
        Assert.True((int)status is >= 200 and < 300, $"{method} {path} -> {(int)status} {json}");
    }
}

public static class Callers
{
    public static Caller Anonymous(this ApiFixture fx) =>
        new(fx.Factory.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true }), "");

    public static async Task<Caller> Register(this ApiFixture fx, string name)
    {
        var email = $"{name}.{Guid.NewGuid().ToString("N")[..8]}@example.com".ToLowerInvariant();
        var caller = new Caller(fx.Factory.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true }), email);
        var (status, body) = await caller.Post("/auth/register", new { name, email, password = "password123" });
        Assert.True(status == HttpStatusCode.Created, $"register -> {(int)status} {body}");
        return caller;
    }
}

/// <summary>A project with a manager, an analyst and a QA member.</summary>
public sealed class Team
{
    public required Caller Pm { get; init; }
    public required Caller Analyst { get; init; }
    public required Caller Qa { get; init; }
    public required string ProjectId { get; init; }

    public static async Task<Team> Create(ApiFixture fx)
    {
        var pm = await fx.Register("pm");
        var analyst = await fx.Register("analyst");
        var qa = await fx.Register("qa");
        var projectId = await pm.Create("/projects", new { name = "Test project", description = "d" });
        await pm.Ok(HttpMethod.Post, $"/projects/{projectId}/members", new { email = analyst.Email, role = "Analyst" });
        await pm.Ok(HttpMethod.Post, $"/projects/{projectId}/members", new { email = qa.Email, role = "QA" });
        return new Team { Pm = pm, Analyst = analyst, Qa = qa, ProjectId = projectId };
    }

    public Task<string> Epic(string name = "Epic", string priority = "Medium") => Pm.Create($"/projects/{ProjectId}/epics", new { name, priority });
    public Task<string> Requirement(string epicId, string title, string priority = "Medium") => Analyst.Create($"/epics/{epicId}/requirements", new { title, priority });
    public Task<string> Test(string requirementId, string title, params string[] steps) =>
        Qa.Create($"/requirements/{requirementId}/tests", new { title, steps = steps.Select(s => new { action = s, expected = "" }).ToArray() });

    public async Task<string[]> StepIds(string testId) =>
        (await Qa.Get($"/tests/{testId}")).Body!["steps"]!.AsArray().Select(s => s!["id"]!.GetValue<string>()).ToArray();

    public Task<(HttpStatusCode Status, JsonNode? Body)> Run(string testId, string[] stepIds, params string[] outcomes) =>
        Qa.Post($"/tests/{testId}/runs", new { results = stepIds.Zip(outcomes).Select(p => new { stepId = p.First, outcome = p.Second, note = "" }).ToArray() });

    public async Task<string> RequirementStatus(string requirementId) =>
        (await Pm.Get($"/requirements/{requirementId}")).Body!["requirement"]!["status"]!.GetValue<string>();
}
