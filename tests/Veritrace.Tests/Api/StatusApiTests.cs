using System.Net;

namespace Veritrace.Tests.Api;

/// <summary>The course's core logic, end to end: results become test, requirement and sprint status.</summary>
[Collection("api")]
public class StatusApiTests(ApiFixture fx)
{
    [PostgresFact] public async Task Failed_step_fails_test_and_requirement_then_passing_verifies_it()
    {
        var team = await Team.Create(fx);
        var req = await team.Requirement(await team.Epic(), "R");
        var test = await team.Test(req, "T", "s1", "s2");
        var steps = await team.StepIds(test);
        Assert.Equal("WaitingForTests", await team.RequirementStatus(req));

        var (status, body) = await team.Run(test, steps, "Passed", "Failed");
        Assert.Equal(HttpStatusCode.Created, status);
        Assert.Equal("Failed", body!["status"]!.GetValue<string>());
        Assert.Equal("Failed", await team.RequirementStatus(req));

        Assert.Equal("Passed", (await team.Run(test, steps, "Passed", "Passed")).Body!["status"]!.GetValue<string>());   // latest run decides
        Assert.Equal("Verified", await team.RequirementStatus(req));
    }

    [PostgresFact] public async Task Steps_missing_from_a_run_count_as_not_run()
    {
        var team = await Team.Create(fx);
        var req = await team.Requirement(await team.Epic(), "R");
        var test = await team.Test(req, "T", "s1", "s2");
        var steps = await team.StepIds(test);
        await team.Run(test, steps[..1], "Passed");
        Assert.Equal("WaitingForTests", await team.RequirementStatus(req));
    }

    [PostgresFact] public async Task Requirement_needs_all_its_tests_to_pass_and_any_failure_wins()
    {
        var team = await Team.Create(fx);
        var req = await team.Requirement(await team.Epic(), "R");
        var t1 = await team.Test(req, "T1", "s");
        var t2 = await team.Test(req, "T2", "s");
        await team.Run(t1, await team.StepIds(t1), "Passed");
        Assert.Equal("WaitingForTests", await team.RequirementStatus(req));          // t2 has not run
        await team.Run(t2, await team.StepIds(t2), "Failed");
        Assert.Equal("Failed", await team.RequirementStatus(req));                    // a failure beats waiting
        await team.Run(t2, await team.StepIds(t2), "Passed");
        Assert.Equal("Verified", await team.RequirementStatus(req));
    }

    [PostgresFact] public async Task One_result_counts_for_every_requirement_the_test_covers_and_updates_the_sprint_board()
    {
        var team = await Team.Create(fx);
        var epic = await team.Epic();
        var r1 = await team.Requirement(epic, "R1");
        var r2 = await team.Requirement(epic, "R2");
        var test = await team.Test(r1, "Shared", "s");
        await team.Qa.Ok(HttpMethod.Post, $"/tests/{test}/requirements/{r2}");
        var sprint = await team.Pm.Create($"/projects/{team.ProjectId}/sprints", new { name = "S" });
        await team.Pm.Ok(HttpMethod.Post, $"/sprints/{sprint}/requirements/{r1}");
        await team.Pm.Ok(HttpMethod.Post, $"/sprints/{sprint}/requirements/{r2}");
        var steps = await team.StepIds(test);

        async Task<(int verified, int failed, int waiting)> Board()
        {
            var s = (await team.Pm.Get($"/sprints/{sprint}/board")).Body!["summary"]!;
            return (s["verified"]!.GetValue<int>(), s["failed"]!.GetValue<int>(), s["waiting"]!.GetValue<int>());
        }
        Assert.Equal((0, 0, 2), await Board());
        await team.Run(test, steps, "Failed");
        Assert.Equal((0, 2, 0), await Board());
        await team.Run(test, steps, "Passed");
        Assert.Equal((2, 0, 0), await Board());
    }

    [PostgresFact] public async Task Run_history_shows_who_ran_the_test_newest_first()
    {
        var team = await Team.Create(fx);
        var req = await team.Requirement(await team.Epic(), "R");
        var test = await team.Test(req, "T", "s");
        var steps = await team.StepIds(test);
        await team.Run(test, steps, "Failed");
        await team.Run(test, steps, "Passed");

        var runs = (await team.Pm.Get($"/tests/{test}/runs")).Body!.AsArray();
        Assert.Equal(2, runs.Count);
        Assert.Equal("Passed", runs[0]!["status"]!.GetValue<string>());
        var history = (await team.Pm.Get($"/projects/{team.ProjectId}/history")).Body!.AsArray();
        Assert.Equal(2, history.Count);
        Assert.Equal("qa", history[0]!["executedBy"]!.GetValue<string>());
    }

    [PostgresFact] public async Task Run_history_numbers_runs_and_shows_each_step_result_and_who_ran_it()
    {
        var team = await Team.Create(fx);
        var req = await team.Requirement(await team.Epic(), "R");
        var test = await team.Test(req, "T", "first", "second");
        var steps = await team.StepIds(test);
        await team.Run(test, steps, "Passed", "Failed");
        await team.Run(test, steps, "Passed", "Passed");

        var runs = (await team.Pm.Get($"/tests/{test}/runs")).Body!.AsArray();
        Assert.Equal([2, 1], runs.Select(r => r!["runNumber"]!.GetValue<int>()).ToArray());     // newest first, numbered from 1
        Assert.All(runs, r => Assert.Equal("qa", r!["executedBy"]!.GetValue<string>()));
        var firstRun = runs[1]!["results"]!.AsArray();
        Assert.Equal(["Passed", "Failed"], firstRun.Select(x => x!["outcome"]!.GetValue<string>()).ToArray());
    }

    [PostgresFact] public async Task A_run_must_name_real_steps_of_that_test()
    {
        var team = await Team.Create(fx);
        var req = await team.Requirement(await team.Epic(), "R");
        var test = await team.Test(req, "T", "s");
        Assert.Equal(HttpStatusCode.BadRequest, (await team.Qa.Post($"/tests/{test}/runs", new { results = new[] { new { stepId = Guid.NewGuid(), outcome = "Passed", note = "" } } })).Status);
        Assert.Equal(HttpStatusCode.BadRequest, (await team.Qa.Post($"/tests/{test}/runs", new { results = Array.Empty<object>() })).Status);
    }

    [PostgresFact] public async Task Dashboard_summarises_status_coverage_and_gaps()
    {
        var team = await Team.Create(fx);
        var epic = await team.Epic();
        var covered = await team.Requirement(epic, "Covered");
        await team.Requirement(epic, "Uncovered");
        var test = await team.Test(covered, "T", "s");
        await team.Run(test, await team.StepIds(test), "Passed");

        var d = (await team.Pm.Get($"/projects/{team.ProjectId}/dashboard")).Body!;
        Assert.Equal(2, d["counts"]!["requirements"]!.GetValue<int>());
        Assert.Equal(1, d["requirements"]!["verified"]!.GetValue<int>());
        Assert.Equal(1, d["requirements"]!["waiting"]!.GetValue<int>());
        Assert.Equal(1, d["gaps"]!["requirementsWithoutTests"]!.GetValue<int>());
        Assert.Equal(1, d["tests"]!["passed"]!.GetValue<int>());
        Assert.Single(d["recent"]!.AsArray());
    }
}
