namespace Veritrace.Api.Domain;

public enum Role { Manager, Analyst, QA }
public enum Priority { Low, Medium, High, Critical }
public enum SprintState { Planned, Active, Completed }
public enum StepOutcome { NotRun, Passed, Failed }
public enum TestStatus { NotRun, Passed, Failed }
public enum RequirementStatus { WaitingForTests, Verified, Failed }

public class User
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required string Email { get; set; }
    public required string Name { get; set; }
    public required string PasswordHash { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class ProjectMember
{
    public Guid ProjectId { get; set; }
    public Guid UserId { get; set; }
    public Role Role { get; set; }
}

public class Project
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required string Name { get; set; }
    public string Description { get; set; } = "";
    public bool IsArchived { get; set; }
    /// <summary>Last number handed out for REQ-n and TEST-n in this project.</summary>
    public int RequirementSeq { get; set; }
    public int TestSeq { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public List<Epic> Epics { get; set; } = [];
    public List<Sprint> Sprints { get; set; } = [];
}

public class Epic
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ProjectId { get; set; }
    public required string Name { get; set; }
    public string Description { get; set; } = "";
    public Priority Priority { get; set; } = Priority.Medium;
    public List<Requirement> Requirements { get; set; } = [];
}

public class Requirement
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid EpicId { get; set; }
    public Guid? SprintId { get; set; }
    /// <summary>Short key within the project: REQ-{Number}.</summary>
    public int Number { get; set; }
    public required string Title { get; set; }
    public string Description { get; set; } = "";
    public string AcceptanceCriteria { get; set; } = "";
    public Priority Priority { get; set; } = Priority.Medium;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public Epic? Epic { get; set; }
    public List<TestCase> TestCases { get; set; } = [];
}

public class Sprint
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ProjectId { get; set; }
    public required string Name { get; set; }
    public string Goal { get; set; } = "";
    public DateOnly? StartDate { get; set; }
    public DateOnly? EndDate { get; set; }
    public SprintState State { get; set; } = SprintState.Planned;
    public List<Requirement> Requirements { get; set; } = [];
}

/// <summary>A test case belongs to a project and may cover several requirements.</summary>
public class TestCase
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ProjectId { get; set; }
    /// <summary>Short key within the project: TEST-{Number}.</summary>
    public int Number { get; set; }
    public List<Requirement> Requirements { get; set; } = [];
    public required string Title { get; set; }
    public string Description { get; set; } = "";
    public List<TestStep> Steps { get; set; } = [];
    public List<TestRun> Runs { get; set; } = [];
}

public class RequirementTest
{
    public Guid RequirementId { get; set; }
    public Guid TestCaseId { get; set; }
}

public class TestStep
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid TestCaseId { get; set; }
    public int Order { get; set; }
    public required string Action { get; set; }
    public string Expected { get; set; } = "";
}

public class TestRun
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid TestCaseId { get; set; }
    public DateTime ExecutedAt { get; set; } = DateTime.UtcNow;
    public Guid? ExecutedByUserId { get; set; }
    public List<StepResult> Results { get; set; } = [];
}

public class StepResult
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid TestRunId { get; set; }
    public Guid TestStepId { get; set; }
    public StepOutcome Outcome { get; set; }
    public string Note { get; set; } = "";
}
