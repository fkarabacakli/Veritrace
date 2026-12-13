using Microsoft.EntityFrameworkCore;
using Veritrace.Api.Common;

namespace Veritrace.Tests;

public class MigrationTests
{
    static AppDbContext NewContext() =>
        new(new DbContextOptionsBuilder<AppDbContext>().UseNpgsql("Host=unused;Database=unused").Options);

    /// <summary>Fails when the model changed but no migration was added (run `dotnet ef migrations add ...`).</summary>
    [Fact] public void Model_has_no_pending_changes()
    {
        using var db = NewContext();
        Assert.False(db.Database.HasPendingModelChanges(), "The model changed but there is no migration for it.");
    }

    [Fact] public void At_least_one_migration_exists()
    {
        using var db = NewContext();
        Assert.NotEmpty(db.Database.GetMigrations());
    }
}
