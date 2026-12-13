using System.Net;

namespace Veritrace.Tests.Api;

/// <summary>REQ-n and TEST-n keys: per project, increasing, never reused by copies.</summary>
[Collection("api")]
public class NumberingApiTests(ApiFixture fx)
{
    static int Number(System.Text.Json.Nodes.JsonNode? n) => n!["number"]!.GetValue<int>();

    [PostgresFact] public async Task Requirements_and_tests_get_increasing_numbers_per_project()
    {
        var a = await Team.Create(fx);
        var b = await Team.Create(fx);
        var ea = await a.Epic();
        var eb = await b.Epic();

        var r1 = await a.Requirement(ea, "First");
        var r2 = await a.Requirement(await a.Epic("Other"), "Second");      // a different epic, same project
        var other = await b.Requirement(eb, "Other project");

        Assert.Equal(1, Number((await a.Pm.Get($"/requirements/{r1}")).Body!["requirement"]));
        Assert.Equal(2, Number((await a.Pm.Get($"/requirements/{r2}")).Body!["requirement"]));
        Assert.Equal(1, Number((await b.Pm.Get($"/requirements/{other}")).Body!["requirement"]));   // own counter

        var t1 = await a.Test(r1, "T1", "s");
        var t2 = await a.Qa.Create($"/projects/{a.ProjectId}/tests", new { title = "T2" });
        var copy = (await a.Qa.Post($"/tests/{t1}/copy")).Body!["id"]!.GetValue<string>();
        Assert.Equal([1, 2, 3], new[] { t1, t2, copy }.Select(id => Number(a.Qa.Get($"/tests/{id}").Result.Body)).ToArray());
    }

    [PostgresFact] public async Task Numbers_are_not_reused_after_delete()
    {
        var team = await Team.Create(fx);
        var epic = await team.Epic();
        var first = await team.Requirement(epic, "First");
        await team.Analyst.Ok(HttpMethod.Delete, $"/requirements/{first}");
        var second = await team.Requirement(epic, "Second");
        Assert.Equal(2, Number((await team.Pm.Get($"/requirements/{second}")).Body!["requirement"]));
    }

    [PostgresFact] public async Task Search_finds_a_requirement_by_its_key()
    {
        var team = await Team.Create(fx);
        var epic = await team.Epic();
        await team.Requirement(epic, "Alpha");
        await team.Requirement(epic, "Beta");
        await team.Requirement(epic, "Gamma");

        foreach (var q in new[] { "REQ-2", "req2", "2" })
        {
            var hits = (await team.Pm.Get($"/projects/{team.ProjectId}/requirements?q={q}")).Body!.AsArray();
            Assert.Single(hits);
            Assert.Equal("Beta", hits[0]!["title"]!.GetValue<string>());
        }
    }

    [PostgresFact] public async Task Parallel_creates_never_share_a_number()
    {
        var team = await Team.Create(fx);
        var epic = await team.Epic();
        var ids = await Task.WhenAll(Enumerable.Range(0, 10).Select(i => team.Requirement(epic, $"R{i}")));
        var numbers = new List<int>();
        foreach (var id in ids) numbers.Add(Number((await team.Pm.Get($"/requirements/{id}")).Body!["requirement"]));
        Assert.Equal(Enumerable.Range(1, 10), numbers.Order());
        Assert.Equal(HttpStatusCode.OK, (await team.Pm.Get($"/projects/{team.ProjectId}/requirements")).Status);
    }
}
