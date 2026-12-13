using Microsoft.EntityFrameworkCore;
using Veritrace.Api.Common;
using Veritrace.Api.Common.Auth;
using Veritrace.Api.Domain;

namespace Veritrace.Api.Features.Dashboard;

public record TestCounts(int Total, int Passed, int Failed, int NotRun);

public class DashboardEndpoints : IEndpoint
{
    public void Map(IEndpointRouteBuilder app)
    {
        // One call for the overview page. Everything is derived from the latest results.
        app.MapGet("/api/projects/{projectId:guid}/dashboard", async (AppDbContext db, Guid projectId) =>
        {
            var reqs = await db.Requirements.Where(r => r.Epic!.ProjectId == projectId).WithTestGraph().ToListAsync();
            var tests = await db.TestCases.Where(t => t.ProjectId == projectId)
                .Include(t => t.Steps).Include(t => t.Runs).ThenInclude(r => r.Results).Include(t => t.Requirements)
                .AsSplitQuery().ToListAsync();
            var sprints = await db.Sprints.Where(s => s.ProjectId == projectId && s.State != SprintState.Completed)
                .OrderBy(s => s.StartDate).ThenBy(s => s.Name).ToListAsync();

            var status = reqs.ToDictionary(r => r.Id, StatusRules.ForRequirement);
            var testStatus = tests.Select(StatusRules.ForTestCase).ToList();

            var recent = await db.TestRuns
                .Where(r => db.TestCases.Any(t => t.Id == r.TestCaseId && t.ProjectId == projectId))
                .OrderByDescending(r => r.ExecutedAt).Take(5)
                .Select(r => new
                {
                    r.Id, r.ExecutedAt, r.TestCaseId,
                    TestTitle = db.TestCases.Where(t => t.Id == r.TestCaseId).Select(t => t.Title).First(),
                    TestNumber = db.TestCases.Where(t => t.Id == r.TestCaseId).Select(t => t.Number).First(),
                    ExecutedBy = db.Users.Where(u => u.Id == r.ExecutedByUserId).Select(u => u.Name).FirstOrDefault(),
                    Failed = r.Results.Count(x => x.Outcome == StepOutcome.Failed),
                    Passed = r.Results.Count(x => x.Outcome == StepOutcome.Passed),
                }).ToListAsync();

            return new
            {
                Counts = new
                {
                    Epics = await db.Epics.CountAsync(e => e.ProjectId == projectId),
                    Requirements = reqs.Count,
                    Tests = tests.Count,
                    Sprints = await db.Sprints.CountAsync(s => s.ProjectId == projectId),
                },
                Requirements = StatusRules.ForSprint(status.Values),
                Tests = new TestCounts(tests.Count,
                    testStatus.Count(s => s == TestStatus.Passed),
                    testStatus.Count(s => s == TestStatus.Failed),
                    testStatus.Count(s => s == TestStatus.NotRun)),
                Gaps = new
                {
                    RequirementsWithoutTests = reqs.Count(r => r.TestCases.Count == 0),
                    TestsWithoutRequirements = tests.Count(t => t.Requirements.Count == 0),
                },
                ActiveSprints = sprints.Select(s => new
                {
                    s.Id, s.Name, s.State, s.Goal, s.EndDate,
                    Summary = StatusRules.ForSprint(reqs.Where(r => r.SprintId == s.Id).Select(r => status[r.Id])),
                }),
                Recent = recent,
            };
        }).Require(Resource.Project, Perm.Read, "projectId");
    }
}
