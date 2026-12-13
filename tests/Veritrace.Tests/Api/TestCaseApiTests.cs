using System.Net;

namespace Veritrace.Tests.Api;

[Collection("api")]
public class TestCaseApiTests(ApiFixture fx)
{
    static string[] Actions(System.Text.Json.Nodes.JsonNode? test) =>
        test!["steps"]!.AsArray().Select(s => s!["action"]!.GetValue<string>()).ToArray();

    [PostgresFact] public async Task Steps_are_stored_in_order()
    {
        var team = await Team.Create(fx);
        var req = await team.Requirement(await team.Epic(), "R");
        var test = await team.Test(req, "T", "first", "second", "third");
        var body = (await team.Qa.Get($"/tests/{test}")).Body!;
        Assert.Equal(["first", "second", "third"], Actions(body));
        Assert.Equal([1, 2, 3], body["steps"]!.AsArray().Select(s => s!["order"]!.GetValue<int>()).ToArray());
    }

    /// <summary>Regression: adding a step to an existing test used to fail with 500.</summary>
    [PostgresFact] public async Task Steps_can_be_added_reordered_edited_and_removed_on_an_existing_test()
    {
        var team = await Team.Create(fx);
        var req = await team.Requirement(await team.Epic(), "R");
        var test = await team.Test(req, "T", "a1", "a2", "a3");
        var ids = await team.StepIds(test);

        await team.Qa.Ok(HttpMethod.Put, $"/tests/{test}", new
        {
            title = "T renamed",
            steps = new object[]
            {
                new { id = ids[2], action = "a3", expected = "" },              // moved first
                new { id = ids[0], action = "a1 edited", expected = "e" },      // edited
                new { action = "brand new", expected = "" },                    // added; a2 is removed
            },
        });
        var body = (await team.Qa.Get($"/tests/{test}")).Body!;
        Assert.Equal("T renamed", body["title"]!.GetValue<string>());
        Assert.Equal(["a3", "a1 edited", "brand new"], Actions(body));
    }

    [PostgresFact] public async Task A_test_can_cover_several_requirements_and_be_unlinked()
    {
        var team = await Team.Create(fx);
        var epic = await team.Epic();
        var r1 = await team.Requirement(epic, "R1");
        var r2 = await team.Requirement(epic, "R2");
        var test = await team.Test(r1, "Shared", "step");

        await team.Qa.Ok(HttpMethod.Post, $"/tests/{test}/requirements/{r2}");
        await team.Qa.Ok(HttpMethod.Post, $"/tests/{test}/requirements/{r2}");     // linking twice is harmless
        Assert.Equal(2, (await team.Qa.Get($"/tests/{test}")).Body!["requirements"]!.AsArray().Count);
        Assert.Single((await team.Qa.Get($"/requirements/{r2}/tests")).Body!.AsArray());

        await team.Qa.Ok(HttpMethod.Delete, $"/tests/{test}/requirements/{r2}");
        Assert.Equal(HttpStatusCode.NotFound, (await team.Qa.Delete($"/tests/{test}/requirements/{r2}")).Status);
        Assert.Empty((await team.Qa.Get($"/requirements/{r2}/tests")).Body!.AsArray());
    }

    [PostgresFact] public async Task A_test_cannot_be_linked_to_a_requirement_of_another_project()
    {
        var a = await Team.Create(fx);
        var b = await Team.Create(fx);
        var test = await a.Test(await a.Requirement(await a.Epic(), "R"), "T", "s");
        var foreign = await b.Requirement(await b.Epic(), "Foreign");
        Assert.Equal(HttpStatusCode.NotFound, (await a.Qa.Post($"/tests/{test}/requirements/{foreign}")).Status);   // not visible to this user at all
    }

    [PostgresFact] public async Task Standalone_tests_can_exist_and_deleting_a_requirement_keeps_its_tests()
    {
        var team = await Team.Create(fx);
        var epic = await team.Epic();
        var r = await team.Requirement(epic, "R");
        var covered = await team.Test(r, "Covered", "s");
        var standalone = await team.Qa.Create($"/projects/{team.ProjectId}/tests", new { title = "Standalone", steps = new[] { new { action = "s", expected = "" } } });
        Assert.Empty((await team.Qa.Get($"/tests/{standalone}")).Body!["requirements"]!.AsArray());

        await team.Analyst.Ok(HttpMethod.Delete, $"/requirements/{r}");
        Assert.Equal(HttpStatusCode.OK, (await team.Qa.Get($"/tests/{covered}")).Status);
        Assert.Equal(2, (await team.Qa.Get($"/projects/{team.ProjectId}/tests")).Body!.AsArray().Count);
    }

    [PostgresFact] public async Task Copy_keeps_steps_and_links_but_not_results()
    {
        var team = await Team.Create(fx);
        var epic = await team.Epic();
        var r1 = await team.Requirement(epic, "R1");
        var r2 = await team.Requirement(epic, "R2");
        var test = await team.Test(r1, "Original", "one", "two");
        await team.Qa.Ok(HttpMethod.Post, $"/tests/{test}/requirements/{r2}");
        await team.Run(test, await team.StepIds(test), "Passed", "Passed");

        var (status, created) = await team.Qa.Post($"/tests/{test}/copy");
        Assert.Equal(HttpStatusCode.Created, status);
        var copy = (await team.Qa.Get($"/tests/{created!["id"]!.GetValue<string>()}")).Body!;
        Assert.Equal("Original (copy)", copy["title"]!.GetValue<string>());
        Assert.Equal(["one", "two"], Actions(copy));
        Assert.Equal(2, copy["requirements"]!.AsArray().Count);
        Assert.Equal("NotRun", copy["status"]!.GetValue<string>());
    }
}
