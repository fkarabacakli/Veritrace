using Microsoft.EntityFrameworkCore;
using Veritrace.Api.Domain;

namespace Veritrace.Api.Common;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<ProjectMember> ProjectMembers => Set<ProjectMember>();
    public DbSet<Project> Projects => Set<Project>();
    public DbSet<Epic> Epics => Set<Epic>();
    public DbSet<Requirement> Requirements => Set<Requirement>();
    public DbSet<Sprint> Sprints => Set<Sprint>();
    public DbSet<TestCase> TestCases => Set<TestCase>();
    public DbSet<TestStep> TestSteps => Set<TestStep>();
    public DbSet<TestRun> TestRuns => Set<TestRun>();
    public DbSet<StepResult> StepResults => Set<StepResult>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Epic>().HasOne<Project>().WithMany(p => p.Epics).HasForeignKey(e => e.ProjectId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<Sprint>().HasOne<Project>().WithMany(p => p.Sprints).HasForeignKey(s => s.ProjectId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<Requirement>().HasOne(r => r.Epic).WithMany(e => e.Requirements).HasForeignKey(r => r.EpicId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<Requirement>().HasOne<Sprint>().WithMany(s => s.Requirements).HasForeignKey(r => r.SprintId).OnDelete(DeleteBehavior.SetNull);
        b.Entity<TestCase>().HasIndex(t => new { t.ProjectId, t.Number }).IsUnique();
        b.Entity<TestCase>().HasOne<Project>().WithMany().HasForeignKey(t => t.ProjectId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<Requirement>().HasMany(r => r.TestCases).WithMany(t => t.Requirements).UsingEntity<RequirementTest>(
            j => j.HasOne<TestCase>().WithMany().HasForeignKey(x => x.TestCaseId).OnDelete(DeleteBehavior.Cascade),
            j => j.HasOne<Requirement>().WithMany().HasForeignKey(x => x.RequirementId).OnDelete(DeleteBehavior.Cascade),
            j => { j.HasKey(x => new { x.RequirementId, x.TestCaseId }); j.ToTable("RequirementTests"); });
        b.Entity<TestStep>().HasOne<TestCase>().WithMany(t => t.Steps).HasForeignKey(s => s.TestCaseId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<TestRun>().HasOne<TestCase>().WithMany(t => t.Runs).HasForeignKey(r => r.TestCaseId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<StepResult>().HasOne<TestRun>().WithMany(r => r.Results).HasForeignKey(s => s.TestRunId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<StepResult>().HasOne<TestStep>().WithMany().HasForeignKey(s => s.TestStepId).OnDelete(DeleteBehavior.Cascade);

        b.Entity<User>().HasIndex(u => u.Email).IsUnique();
        b.Entity<ProjectMember>().HasKey(m => new { m.ProjectId, m.UserId });
        b.Entity<ProjectMember>().HasOne<Project>().WithMany().HasForeignKey(m => m.ProjectId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<ProjectMember>().HasOne<User>().WithMany().HasForeignKey(m => m.UserId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<ProjectMember>().Property(m => m.Role).HasConversion<string>();

        b.Entity<Epic>().Property(e => e.Priority).HasConversion<string>();
        b.Entity<Requirement>().Property(e => e.Priority).HasConversion<string>();
        b.Entity<Sprint>().Property(e => e.State).HasConversion<string>();
        b.Entity<StepResult>().Property(e => e.Outcome).HasConversion<string>();
    }
}
