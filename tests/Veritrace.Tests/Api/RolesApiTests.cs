using System.Net;

namespace Veritrace.Tests.Api;

/// <summary>Server-side permission checks: the UI only hides controls, the API refuses.</summary>
[Collection("api")]
public class RolesApiTests(ApiFixture fx)
{
    [PostgresFact] public async Task Qa_cannot_delete_or_edit_requirements()
    {
        var team = await Team.Create(fx);
        var req = await team.Requirement(await team.Epic(), "R");
        Assert.Equal(HttpStatusCode.Forbidden, (await team.Qa.Delete($"/requirements/{req}")).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await team.Qa.Put($"/requirements/{req}", new { title = "x" })).Status);
        Assert.Equal(HttpStatusCode.OK, (await team.Qa.Get($"/requirements/{req}")).Status);     // reading is fine
    }

    [PostgresFact] public async Task Analyst_cannot_write_tests_run_them_or_manage_sprints_and_epics()
    {
        var team = await Team.Create(fx);
        var epic = await team.Epic();
        var req = await team.Requirement(epic, "R");
        var test = await team.Test(req, "T", "s");
        var step = (await team.StepIds(test))[0];

        Assert.Equal(HttpStatusCode.Forbidden, (await team.Analyst.Post($"/requirements/{req}/tests", new { title = "x" })).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await team.Analyst.Post($"/tests/{test}/runs", new { results = new[] { new { stepId = step, outcome = "Passed", note = "" } } })).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await team.Analyst.Post($"/projects/{team.ProjectId}/sprints", new { name = "x" })).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await team.Analyst.Post($"/projects/{team.ProjectId}/epics", new { name = "x" })).Status);
    }

    [PostgresFact] public async Task Qa_cannot_manage_epics_sprints_or_members()
    {
        var team = await Team.Create(fx);
        Assert.Equal(HttpStatusCode.Forbidden, (await team.Qa.Post($"/projects/{team.ProjectId}/epics", new { name = "x" })).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await team.Qa.Post($"/projects/{team.ProjectId}/sprints", new { name = "x" })).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await team.Qa.Post($"/projects/{team.ProjectId}/members", new { email = "a@b.co", role = "QA" })).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await team.Qa.Post($"/projects/{team.ProjectId}/archive")).Status);
    }

    [PostgresFact] public async Task Manager_can_do_everything_a_team_member_can()
    {
        var team = await Team.Create(fx);
        var epic = await team.Epic();
        var req = await team.Pm.Create($"/epics/{epic}/requirements", new { title = "By manager" });
        var test = await team.Pm.Create($"/requirements/{req}/tests", new { title = "T", steps = new[] { new { action = "s", expected = "" } } });
        var step = (await team.StepIds(test))[0];
        Assert.Equal(HttpStatusCode.Created, (await team.Pm.Post($"/tests/{test}/runs", new { results = new[] { new { stepId = step, outcome = "Passed", note = "" } } })).Status);
    }

    [PostgresFact] public async Task Outsiders_cannot_see_or_touch_a_project()
    {
        var team = await Team.Create(fx);
        var epic = await team.Epic();
        var req = await team.Requirement(epic, "R");
        var test = await team.Test(req, "T", "s");
        var outsider = await fx.Register("outsider");

        foreach (var path in new[] { $"/projects/{team.ProjectId}", $"/projects/{team.ProjectId}/requirements", $"/requirements/{req}", $"/tests/{test}",
                                     $"/projects/{team.ProjectId}/dashboard", $"/projects/{team.ProjectId}/members", $"/tests/{test}/runs" })
            Assert.Equal(HttpStatusCode.NotFound, (await outsider.Get(path)).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await outsider.Delete($"/requirements/{req}")).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await outsider.Post($"/projects/{team.ProjectId}/epics", new { name = "x" })).Status);
    }
}
