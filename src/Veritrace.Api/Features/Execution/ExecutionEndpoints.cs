using Microsoft.EntityFrameworkCore;
using Veritrace.Api.Common;
using Veritrace.Api.Common.Auth;
using Veritrace.Api.Domain;

namespace Veritrace.Api.Features.Execution;

public record StepResultInput(Guid StepId, StepOutcome Outcome, string? Note);
public record RunInput(List<StepResultInput>? Results);

public class ExecutionEndpoints : IEndpoint
{
    public void Map(IEndpointRouteBuilder app)
    {
        // Records one run. Steps left out count as not run.
        app.MapPost("/api/tests/{id:guid}/runs", async (AppDbContext db, HttpContext http, Guid id, RunInput input) =>
        {
            var tc = await db.TestCases.Include(t => t.Steps).FirstOrDefaultAsync(t => t.Id == id);
            if (tc is null) return Results.NotFound();
            if (input.Results is null || input.Results.Count == 0) return Support.Invalid("results", "At least one step result is required.");
            var valid = tc.Steps.Select(s => s.Id).ToHashSet();
            if (input.Results.Any(r => !valid.Contains(r.StepId))) return Support.Invalid("results", "Unknown step.");

            var run = new TestRun { TestCaseId = id, ExecutedByUserId = http.User.Id() };
            foreach (var r in input.Results)
                run.Results.Add(new StepResult { TestStepId = r.StepId, Outcome = r.Outcome, Note = r.Note?.Trim() ?? "" });
            db.TestRuns.Add(run);
            await db.SaveChangesAsync();

            var status = StatusRules.ForTest(tc.Steps.Select(s =>
                run.Results.FirstOrDefault(x => x.TestStepId == s.Id)?.Outcome ?? StepOutcome.NotRun));
            return Results.Created($"/api/tests/{id}/runs/{run.Id}", new { run.Id, run.ExecutedAt, Status = status });
        }).Require(Resource.TestCase, Perm.RunTests);

        app.MapGet("/api/tests/{id:guid}/runs", async (AppDbContext db, Guid id) =>
        {
            var tc = await db.TestCases.Include(t => t.Steps)
                .Include(t => t.Runs).ThenInclude(r => r.Results).AsSplitQuery().FirstOrDefaultAsync(t => t.Id == id);
            if (tc is null) return Results.NotFound();
            var userIds = tc.Runs.Where(r => r.ExecutedByUserId != null).Select(r => r.ExecutedByUserId!.Value).Distinct().ToList();
            var names = await db.Users.Where(u => userIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.Name);
            var ordered = tc.Runs.OrderBy(r => r.ExecutedAt).Select((r, i) => (Run: r, Number: i + 1)).Reverse().ToList();
            return Results.Ok(ordered.Select(x => x.Run).Select(r => new
            {
                r.Id, r.ExecutedAt,
                RunNumber = ordered.First(o => o.Run.Id == r.Id).Number,
                ExecutedBy = r.ExecutedByUserId is { } uid ? names.GetValueOrDefault(uid) : null,
                Status = StatusRules.ForTest(tc.Steps.Select(s => r.Results.FirstOrDefault(x => x.TestStepId == s.Id)?.Outcome ?? StepOutcome.NotRun)),
                // In step order, so the response is stable.
                Results = r.Results.OrderBy(x => tc.Steps.FirstOrDefault(st => st.Id == x.TestStepId)?.Order ?? int.MaxValue).Select(x => new { x.TestStepId, x.Outcome, x.Note })
            }));
        }).Require(Resource.TestCase, Perm.Read);

        // Project-wide recent activity.
        app.MapGet("/api/projects/{projectId:guid}/history", async (AppDbContext db, Guid projectId, int? take) =>
            await db.TestRuns
                .Where(r => db.TestCases.Any(t => t.Id == r.TestCaseId && t.ProjectId == projectId))
                .OrderByDescending(r => r.ExecutedAt).Take(Math.Clamp(take ?? 50, 1, 200))
                .Select(r => new
                {
                    r.Id, r.ExecutedAt, r.TestCaseId,
                    ExecutedBy = db.Users.Where(u => u.Id == r.ExecutedByUserId).Select(u => u.Name).FirstOrDefault(),
                    TestTitle = db.TestCases.Where(t => t.Id == r.TestCaseId).Select(t => t.Title).First(),
                    TestNumber = db.TestCases.Where(t => t.Id == r.TestCaseId).Select(t => t.Number).First(),
                    Failed = r.Results.Count(x => x.Outcome == StepOutcome.Failed),
                    Passed = r.Results.Count(x => x.Outcome == StepOutcome.Passed)
                }).ToListAsync())
            .Require(Resource.Project, Perm.Read, "projectId");
    }
}
