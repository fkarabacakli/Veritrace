using Veritrace.Api.Domain;

namespace Veritrace.Api.Common.Auth;

public enum Perm { Read, ManageProject, ManageMembers, ManageEpics, ManageSprints, WriteRequirements, WriteTests, RunTests }

/// <summary>Who may do what. Manager: everything. Analyst: requirements. QA: test cases and runs.</summary>
public static class Permissions
{
    public static bool Allows(Role role, Perm perm) => perm switch
    {
        Perm.Read => true,
        Perm.WriteRequirements => role is Role.Manager or Role.Analyst,
        Perm.WriteTests or Perm.RunTests => role is Role.Manager or Role.QA,
        _ => role == Role.Manager, // project, members, epics, sprints
    };
}
