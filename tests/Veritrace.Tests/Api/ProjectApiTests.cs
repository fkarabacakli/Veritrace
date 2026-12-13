using System.Net;

namespace Veritrace.Tests.Api;

[Collection("api")]
public class ProjectApiTests(ApiFixture fx)
{
    [PostgresFact] public async Task Creator_becomes_manager_and_can_edit()
    {
        var pm = await fx.Register("pm");
        var id = await pm.Create("/projects", new { name = "First", description = "d" });
        var project = (await pm.Get($"/projects/{id}")).Body!;
        Assert.Equal("Manager", project["role"]!.GetValue<string>());

        await pm.Ok(HttpMethod.Put, $"/projects/{id}", new { name = "Renamed", description = "new" });
        Assert.Equal("Renamed", (await pm.Get($"/projects/{id}")).Body!["name"]!.GetValue<string>());
        Assert.Equal(HttpStatusCode.BadRequest, (await pm.Put($"/projects/{id}", new { name = " " })).Status);
    }

    [PostgresFact] public async Task Projects_are_private_to_members()
    {
        var pm = await fx.Register("pm");
        var stranger = await fx.Register("stranger");
        var id = await pm.Create("/projects", new { name = "Private" });
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.Get($"/projects/{id}")).Status);
        Assert.Empty((await stranger.Get("/projects")).Body!.AsArray());
    }

    [PostgresFact] public async Task Archived_project_is_hidden_and_read_only_until_restored()
    {
        var team = await Team.Create(fx);
        var epicId = await team.Epic();
        await team.Pm.Ok(HttpMethod.Post, $"/projects/{team.ProjectId}/archive");

        var visible = (await team.Pm.Get("/projects")).Body!.AsArray();
        Assert.DoesNotContain(visible, p => p!["id"]!.GetValue<string>() == team.ProjectId);
        var all = (await team.Pm.Get("/projects?includeArchived=true")).Body!.AsArray();
        Assert.Contains(all, p => p!["id"]!.GetValue<string>() == team.ProjectId);

        Assert.Equal(HttpStatusCode.OK, (await team.Pm.Get($"/projects/{team.ProjectId}/requirements")).Status);   // reading still works
        Assert.Equal(HttpStatusCode.Conflict, (await team.Pm.Post($"/projects/{team.ProjectId}/epics", new { name = "x" })).Status);
        Assert.Equal(HttpStatusCode.Conflict, (await team.Analyst.Post($"/epics/{epicId}/requirements", new { title = "x" })).Status);
        Assert.Equal(HttpStatusCode.Conflict, (await team.Pm.Put($"/projects/{team.ProjectId}", new { name = "x" })).Status);

        await team.Pm.Ok(HttpMethod.Post, $"/projects/{team.ProjectId}/unarchive");
        Assert.Equal(HttpStatusCode.Created, (await team.Pm.Post($"/projects/{team.ProjectId}/epics", new { name = "again" })).Status);
    }

    [PostgresFact] public async Task Members_can_be_added_changed_and_removed_but_a_manager_always_remains()
    {
        var pm = await fx.Register("pm");
        var qa = await fx.Register("qa");
        var id = await pm.Create("/projects", new { name = "Team" });

        Assert.Equal(HttpStatusCode.BadRequest, (await pm.Post($"/projects/{id}/members", new { email = "ghost@example.com", role = "QA" })).Status);
        await pm.Ok(HttpMethod.Post, $"/projects/{id}/members", new { email = qa.Email, role = "QA" });
        Assert.Equal(HttpStatusCode.BadRequest, (await pm.Post($"/projects/{id}/members", new { email = qa.Email, role = "QA" })).Status);   // duplicate
        Assert.Equal(2, (await pm.Get($"/projects/{id}/members")).Body!.AsArray().Count);

        var me = (await pm.Get("/auth/me")).Body!["id"]!.GetValue<string>();
        Assert.Equal(HttpStatusCode.BadRequest, (await pm.Put($"/projects/{id}/members/{me}", new { role = "QA" })).Status);
        Assert.Equal(HttpStatusCode.BadRequest, (await pm.Delete($"/projects/{id}/members/{me}")).Status);

        var qaId = (await qa.Get("/auth/me")).Body!["id"]!.GetValue<string>();
        await pm.Ok(HttpMethod.Put, $"/projects/{id}/members/{qaId}", new { role = "Analyst" });
        Assert.Equal("Analyst", (await qa.Get($"/projects/{id}")).Body!["role"]!.GetValue<string>());
        await pm.Ok(HttpMethod.Delete, $"/projects/{id}/members/{qaId}");
        Assert.Equal(HttpStatusCode.NotFound, (await qa.Get($"/projects/{id}")).Status);
    }
}
