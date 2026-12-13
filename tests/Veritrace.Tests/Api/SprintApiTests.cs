using System.Net;

namespace Veritrace.Tests.Api;

[Collection("api")]
public class SprintApiTests(ApiFixture fx)
{
    static object Sprint(string name, string state = "Planned", string goal = "g") =>
        new { name, goal, startDate = "2026-12-14", endDate = "2026-12-21", state };

    [PostgresFact] public async Task Sprint_has_a_goal_and_requirements_can_be_added_and_removed()
    {
        var team = await Team.Create(fx);
        var epic = await team.Epic();
        var r1 = await team.Requirement(epic, "R1");
        var r2 = await team.Requirement(epic, "R2");
        var sprint = await team.Pm.Create($"/projects/{team.ProjectId}/sprints", new { name = "S1", goal = "Ship borrowing", startDate = "2026-12-14", endDate = "2026-12-21" });

        await team.Pm.Ok(HttpMethod.Post, $"/sprints/{sprint}/requirements/{r1}");
        await team.Pm.Ok(HttpMethod.Post, $"/sprints/{sprint}/requirements/{r2}");
        var board = (await team.Pm.Get($"/sprints/{sprint}/board")).Body!;
        Assert.Equal("Ship borrowing", board["sprint"]!["goal"]!.GetValue<string>());
        Assert.Equal(2, board["summary"]!["total"]!.GetValue<int>());

        await team.Pm.Ok(HttpMethod.Delete, $"/sprints/{sprint}/requirements/{r2}");
        Assert.Equal(1, (await team.Pm.Get($"/sprints/{sprint}/board")).Body!["summary"]!["total"]!.GetValue<int>());
    }

    [PostgresFact] public async Task Sprint_states_can_change()
    {
        var team = await Team.Create(fx);
        var sprint = await team.Pm.Create($"/projects/{team.ProjectId}/sprints", Sprint("S"));
        foreach (var state in new[] { "Active", "Completed", "Active", "Planned" })
            await team.Pm.Ok(HttpMethod.Put, $"/sprints/{sprint}", Sprint("S", state));
    }

    [PostgresFact] public async Task Completed_sprint_is_read_only_until_reopened()
    {
        var team = await Team.Create(fx);
        var epic = await team.Epic();
        var r1 = await team.Requirement(epic, "R1");
        var r2 = await team.Requirement(epic, "R2");
        var sprint = await team.Pm.Create($"/projects/{team.ProjectId}/sprints", Sprint("S", "Active"));
        await team.Pm.Ok(HttpMethod.Post, $"/sprints/{sprint}/requirements/{r1}");
        await team.Pm.Ok(HttpMethod.Put, $"/sprints/{sprint}", Sprint("S", "Completed"));

        Assert.Equal(HttpStatusCode.Conflict, (await team.Pm.Post($"/sprints/{sprint}/requirements/{r2}")).Status);
        Assert.Equal(HttpStatusCode.Conflict, (await team.Pm.Delete($"/sprints/{sprint}/requirements/{r1}")).Status);
        Assert.Equal(HttpStatusCode.Conflict, (await team.Pm.Put($"/sprints/{sprint}", Sprint("Renamed", "Completed"))).Status);

        await team.Pm.Ok(HttpMethod.Put, $"/sprints/{sprint}", Sprint("S", "Active"));          // reopening is allowed
        await team.Pm.Ok(HttpMethod.Post, $"/sprints/{sprint}/requirements/{r2}");
    }

    [PostgresFact] public async Task A_requirement_cannot_join_a_sprint_of_another_project()
    {
        var a = await Team.Create(fx);
        var b = await Team.Create(fx);
        var sprint = await a.Pm.Create($"/projects/{a.ProjectId}/sprints", Sprint("S"));
        var foreign = await b.Requirement(await b.Epic(), "Foreign");
        Assert.Equal(HttpStatusCode.NotFound, (await a.Pm.Post($"/sprints/{sprint}/requirements/{foreign}")).Status);
    }
}
