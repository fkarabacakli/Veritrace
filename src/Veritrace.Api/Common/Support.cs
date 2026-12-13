using Microsoft.EntityFrameworkCore;
using Veritrace.Api.Domain;

namespace Veritrace.Api.Common;

public static class Support
{
    /// <summary>Loads a requirement with everything needed to derive its status.</summary>
    public static IQueryable<Requirement> WithTestGraph(this IQueryable<Requirement> q) =>
        q.Include(r => r.TestCases).ThenInclude(t => t.Steps)
         .Include(r => r.TestCases).ThenInclude(t => t.Runs).ThenInclude(r => r.Results)
         .AsSplitQuery();

    public static IResult Invalid(string field, string message) =>
        Results.ValidationProblem(new Dictionary<string, string[]> { [field] = [message] });
}

public record RequirementDto(Guid Id, int Number, Guid EpicId, string EpicName, Guid? SprintId, string Title, string Description,
    string AcceptanceCriteria, Priority Priority, RequirementStatus Status, int TestCount, int PassedTests, DateTime UpdatedAt);

public static class Mapping
{
    public static RequirementDto ToDto(this Requirement r) =>
        new(r.Id, r.Number, r.EpicId, r.Epic?.Name ?? "", r.SprintId, r.Title, r.Description, r.AcceptanceCriteria,
            r.Priority, StatusRules.ForRequirement(r), r.TestCases.Count,
            r.TestCases.Count(t => StatusRules.ForTestCase(t) == TestStatus.Passed), r.UpdatedAt);
}
