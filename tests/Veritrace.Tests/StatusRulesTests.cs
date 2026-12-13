using Veritrace.Api.Domain;
using static Veritrace.Api.Domain.StepOutcome;

namespace Veritrace.Tests;

public class StatusRulesTests
{
    [Fact] public void Test_fails_when_any_step_failed() =>
        Assert.Equal(TestStatus.Failed, StatusRules.ForTest([Passed, Failed, NotRun]));

    [Fact] public void Test_passes_when_all_steps_passed() =>
        Assert.Equal(TestStatus.Passed, StatusRules.ForTest([Passed, Passed]));

    [Fact] public void Test_not_run_when_some_steps_missing() =>
        Assert.Equal(TestStatus.NotRun, StatusRules.ForTest([Passed, NotRun]));

    [Fact] public void Test_without_steps_is_not_run() =>
        Assert.Equal(TestStatus.NotRun, StatusRules.ForTest([]));

    [Fact] public void Requirement_verified_when_all_tests_passed() =>
        Assert.Equal(RequirementStatus.Verified, StatusRules.ForRequirement([TestStatus.Passed, TestStatus.Passed]));

    [Fact] public void Requirement_failed_when_any_test_failed() =>
        Assert.Equal(RequirementStatus.Failed, StatusRules.ForRequirement([TestStatus.Passed, TestStatus.Failed, TestStatus.NotRun]));

    [Fact] public void Requirement_waiting_when_tests_not_run() =>
        Assert.Equal(RequirementStatus.WaitingForTests, StatusRules.ForRequirement([TestStatus.Passed, TestStatus.NotRun]));

    [Fact] public void Requirement_without_tests_is_waiting() =>
        Assert.Equal(RequirementStatus.WaitingForTests, StatusRules.ForRequirement(Array.Empty<TestStatus>()));

    [Fact] public void Sprint_summary_counts_statuses()
    {
        var s = StatusRules.ForSprint([RequirementStatus.Verified, RequirementStatus.Failed, RequirementStatus.WaitingForTests, RequirementStatus.Verified]);
        Assert.Equal(new SprintSummary(4, 2, 1, 1), s);
    }

    [Fact] public void Latest_run_decides_test_status()
    {
        var step = new TestStep { Action = "a", Order = 1 };
        var tc = new TestCase { Title = "t", Steps = [step] };
        tc.Runs.Add(new TestRun { ExecutedAt = DateTime.UtcNow.AddMinutes(-5), Results = [new StepResult { TestStepId = step.Id, Outcome = Failed }] });
        tc.Runs.Add(new TestRun { ExecutedAt = DateTime.UtcNow, Results = [new StepResult { TestStepId = step.Id, Outcome = Passed }] });
        Assert.Equal(TestStatus.Passed, StatusRules.ForTestCase(tc));
    }

    [Fact] public void Step_missing_in_latest_run_counts_as_not_run()
    {
        var s1 = new TestStep { Action = "a", Order = 1 };
        var s2 = new TestStep { Action = "b", Order = 2 };
        var tc = new TestCase { Title = "t", Steps = [s1, s2] };
        tc.Runs.Add(new TestRun { Results = [new StepResult { TestStepId = s1.Id, Outcome = Passed }] });
        Assert.Equal(TestStatus.NotRun, StatusRules.ForTestCase(tc));
    }
}
