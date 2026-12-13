using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Veritrace.Api.Common;

/// <summary>
/// Lets `dotnet ef` create the context without starting the app (no database, seed or startup code runs).
/// The connection string is a placeholder: generating migrations never connects.
/// </summary>
public class DesignTimeFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    public AppDbContext CreateDbContext(string[] args) =>
        new(new DbContextOptionsBuilder<AppDbContext>().UseNpgsql("Host=design-time;Database=design-time").Options);
}
