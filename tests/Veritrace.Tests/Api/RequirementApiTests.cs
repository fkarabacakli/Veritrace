using System.Net;

namespace Veritrace.Tests.Api;

[Collection("api")]
public class RequirementApiTests(ApiFixture fx)
{
    [PostgresFact] public async Task Epics_have_a_priority_and_can_be_edited()
    {
        var team = await Team.Create(fx);
        var epicId = await team.Epic("Auth", "Critical");
        await team.Pm.Ok(HttpMethod.Put, $"/epics/{epicId}", new { name = "Auth 2", priority = "Low" });
        var epics = (await team.Pm.Get($"/projects/{team.ProjectId}/epics")).Body!.AsArray();
        Assert.Equal("Auth 2", epics[0]!["name"]!.GetValue<string>());
        Assert.Equal("Low", epics[0]!["priority"]!.GetValue<string>());
    }

    [PostgresFact] public async Task Requirement_can_be_created_edited_and_deleted()
    {
        var team = await Team.Create(fx);
        var epicId = await team.Epic();
        var id = await team.Analyst.Create($"/epics/{epicId}/requirements", new { title = "Login", acceptanceCriteria = "works", priority = "High" });
        await team.Analyst.Ok(HttpMethod.Put, $"/requirements/{id}", new { title = "Login v2", acceptanceCriteria = "works well", priority = "Critical" });

        var r = (await team.Pm.Get($"/requirements/{id}")).Body!["requirement"]!;
        Assert.Equal("Login v2", r["title"]!.GetValue<string>());
        Assert.Equal("works well", r["acceptanceCriteria"]!.GetValue<string>());
        Assert.Equal("Critical", r["priority"]!.GetValue<string>());

        Assert.Equal(HttpStatusCode.BadRequest, (await team.Analyst.Post($"/epics/{epicId}/requirements", new { title = "" })).Status);
        await team.Analyst.Ok(HttpMethod.Delete, $"/requirements/{id}");
        Assert.Equal(HttpStatusCode.NotFound, (await team.Pm.Get($"/requirements/{id}")).Status);
    }

    [PostgresFact] public async Task Requirements_filter_by_epic_priority_text_and_status()
    {
        var team = await Team.Create(fx);
        var e1 = await team.Epic("One");
        var e2 = await team.Epic("Two");
        await team.Requirement(e1, "Alpha", "High");
        var beta = await team.Requirement(e2, "Beta", "Low");
        await team.Requirement(e2, "Gamma", "Medium");

        async Task<int> Count(string query) => (await team.Pm.Get($"/projects/{team.ProjectId}/requirements{query}")).Body!.AsArray().Count;
        Assert.Equal(3, await Count(""));
        Assert.Equal(2, await Count($"?epicId={e2}"));
        Assert.Equal(1, await Count("?priority=Low"));
        Assert.Equal(1, await Count("?q=gam"));
        Assert.Equal(3, await Count("?status=WaitingForTests"));
        Assert.Equal(0, await Count("?status=Verified"));

        var test = await team.Test(beta, "T", "step");
        await team.Run(test, await team.StepIds(test), "Passed");
        Assert.Equal(1, await Count("?status=Verified"));
    }
}
