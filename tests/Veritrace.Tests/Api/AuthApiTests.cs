using System.Net;

namespace Veritrace.Tests.Api;

[Collection("api")]
public class AuthApiTests(ApiFixture fx)
{
    [PostgresFact] public async Task Requests_without_login_get_401()
    {
        var anon = fx.Anonymous();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anon.Get("/projects")).Status);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anon.Get("/auth/me")).Status);
    }

    [PostgresFact] public async Task Health_is_open_without_login()
    {
        var res = await fx.Factory.CreateClient().GetAsync("/healthz");
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await fx.Factory.CreateClient().GetAsync("/readyz")).StatusCode);
    }

    [PostgresFact] public async Task Register_validates_input()
    {
        var anon = fx.Anonymous();
        Assert.Equal(HttpStatusCode.BadRequest, (await anon.Post("/auth/register", new { name = "A", email = "not-an-email", password = "password123" })).Status);
        Assert.Equal(HttpStatusCode.BadRequest, (await anon.Post("/auth/register", new { name = "A", email = "a@b.co", password = "short" })).Status);
        Assert.Equal(HttpStatusCode.BadRequest, (await anon.Post("/auth/register", new { name = " ", email = "a@b.co", password = "password123" })).Status);
    }

    [PostgresFact] public async Task Duplicate_email_is_rejected_case_insensitively()
    {
        var first = await fx.Register("dup");
        var (status, _) = await fx.Anonymous().Post("/auth/register", new { name = "X", email = first.Email.ToUpperInvariant(), password = "password123" });
        Assert.Equal(HttpStatusCode.BadRequest, status);
    }

    [PostgresFact] public async Task Login_logout_and_me()
    {
        var user = await fx.Register("login");
        Assert.Equal(HttpStatusCode.OK, (await user.Get("/auth/me")).Status);       // registering signs in

        var other = fx.Anonymous();
        Assert.Equal(HttpStatusCode.Unauthorized, (await other.Post("/auth/login", new { email = user.Email, password = "wrong-password" })).Status);
        Assert.Equal(HttpStatusCode.OK, (await other.Post("/auth/login", new { email = user.Email, password = "password123" })).Status);
        Assert.Equal(user.Email, (await other.Get("/auth/me")).Body!["email"]!.GetValue<string>());

        await other.Post("/auth/logout");
        Assert.Equal(HttpStatusCode.Unauthorized, (await other.Get("/auth/me")).Status);
    }

    [PostgresFact] public async Task Wrong_email_and_wrong_password_look_the_same()
    {
        var user = await fx.Register("same");
        var anon = fx.Anonymous();
        var a = await anon.Post("/auth/login", new { email = user.Email, password = "nope-nope" });
        var b = await anon.Post("/auth/login", new { email = "nobody@example.com", password = "nope-nope" });
        Assert.Equal(a.Status, b.Status);
        Assert.Equal(a.Body!["title"]!.GetValue<string>(), b.Body!["title"]!.GetValue<string>());
    }

    [PostgresFact] public async Task Demo_login_is_off_without_demo_password()
    {
        var anon = fx.Anonymous();
        Assert.False((await anon.Get("/auth/demo")).Body!["enabled"]!.GetValue<bool>());
        Assert.Equal(HttpStatusCode.NotFound, (await anon.Post("/auth/demo-login", new { email = "pm@veritrace.demo" })).Status);
    }

    [PostgresFact] public async Task Demo_login_works_only_for_the_three_demo_emails_when_enabled()
    {
        var factory = await fx.StartAsync("Demo-Password-1");
        Caller NewCaller() => new(factory.CreateClient(new Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactoryClientOptions { HandleCookies = true }), "");

        var info = (await NewCaller().Get("/auth/demo")).Body!;
        Assert.True(info["enabled"]!.GetValue<bool>());
        Assert.Equal(3, info["accounts"]!.AsArray().Count);

        var qa = NewCaller();
        Assert.Equal(HttpStatusCode.OK, (await qa.Post("/auth/demo-login", new { email = "qa@veritrace.demo" })).Status);
        Assert.Equal("qa@veritrace.demo", (await qa.Get("/auth/me")).Body!["email"]!.GetValue<string>());
        Assert.Single((await qa.Get("/projects")).Body!.AsArray());      // the seeded sample project

        Assert.Equal(HttpStatusCode.NotFound, (await NewCaller().Post("/auth/demo-login", new { email = "someone@example.com" })).Status);
        Assert.Equal(HttpStatusCode.OK, (await NewCaller().Post("/auth/login", new { email = "pm@veritrace.demo", password = "Demo-Password-1" })).Status);
    }

    [PostgresFact] public async Task Too_many_sign_in_attempts_are_rate_limited()
    {
        var factory = await fx.StartAsync(null, authLimit: 3);
        var anon = new Caller(factory.CreateClient(), "");
        var statuses = new List<HttpStatusCode>();
        for (var i = 0; i < 5; i++) statuses.Add((await anon.Post("/auth/login", new { email = "a@b.co", password = "wrong-password" })).Status);
        Assert.Equal([HttpStatusCode.Unauthorized, HttpStatusCode.Unauthorized, HttpStatusCode.Unauthorized, HttpStatusCode.TooManyRequests, HttpStatusCode.TooManyRequests], statuses);
    }
}
