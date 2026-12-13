namespace Veritrace.Api.Domain;

/// <summary>Pure rules: how step results become test, requirement and sprint status.</summary>
public static class StatusRules
{
    public static TestStatus ForTest(IEnumerable<StepOutcome> steps)
    {
        var list = steps.ToList();
        if (list.Any(s => s == StepOutcome.Failed)) return TestStatus.Failed;
        if (list.Count > 0 && list.All(s => s == StepOutcome.Passed)) return TestStatus.Passed;
        return TestStatus.NotRun;
    }

    public static RequirementStatus ForRequirement(IEnumerable<TestStatus> tests)
    {
        var list = tests.ToList();
        if (list.Any(t => t == TestStatus.Failed)) return RequirementStatus.Failed;
        if (list.Count > 0 && list.All(t => t == TestStatus.Passed)) return RequirementStatus.Verified;
        return RequirementStatus.WaitingForTests;
    }

    public static SprintSummary ForSprint(IEnumerable<RequirementStatus> reqs)
    {
        var list = reqs.ToList();
        return new SprintSummary(
            list.Count,
            list.Count(r => r == RequirementStatus.Verified),
            list.Count(r => r == RequirementStatus.Failed),
            list.Count(r => r == RequirementStatus.WaitingForTests));
    }

    /// <summary>Status of one test from its steps and the latest run (steps without a result count as not run).</summary>
    public static TestStatus ForTestCase(TestCase tc)
    {
        var latest = tc.Runs.OrderByDescending(r => r.ExecutedAt).FirstOrDefault();
        if (latest is null) return TestStatus.NotRun;
        var byStep = latest.Results.ToDictionary(r => r.TestStepId, r => r.Outcome);
        return ForTest(tc.Steps.Select(s => byStep.GetValueOrDefault(s.Id, StepOutcome.NotRun)));
    }

    public static RequirementStatus ForRequirement(Requirement r) =>
        ForRequirement(r.TestCases.Select(ForTestCase));
}

public record SprintSummary(int Total, int Verified, int Failed, int Waiting);
