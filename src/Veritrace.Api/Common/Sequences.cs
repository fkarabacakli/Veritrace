using Microsoft.EntityFrameworkCore;

namespace Veritrace.Api.Common;

/// <summary>
/// Hands out REQ-n and TEST-n numbers per project. One atomic UPDATE ... RETURNING, so two
/// requests at the same time never get the same number (a failed save may leave a gap, which is fine).
/// ToListAsync, not SingleAsync: EF must not wrap the UPDATE in a SELECT.
/// </summary>
public static class Sequences
{
    public static async Task<int> NextRequirement(AppDbContext db, Guid projectId) =>
        (await db.Database.SqlQuery<int>($"UPDATE \"Projects\" SET \"RequirementSeq\" = \"RequirementSeq\" + 1 WHERE \"Id\" = {projectId} RETURNING \"RequirementSeq\" AS \"Value\"").ToListAsync()).Single();

    public static async Task<int> NextTest(AppDbContext db, Guid projectId) =>
        (await db.Database.SqlQuery<int>($"UPDATE \"Projects\" SET \"TestSeq\" = \"TestSeq\" + 1 WHERE \"Id\" = {projectId} RETURNING \"TestSeq\" AS \"Value\"").ToListAsync()).Single();
}
