using Microsoft.EntityFrameworkCore;
using Veritrace.Api.Common.Auth;
using Veritrace.Api.Domain;

namespace Veritrace.Api.Common;

/// <summary>
/// Optional demo data for evaluation. Runs only when DEMO_PASSWORD is set, and only once.
/// The three demo users share that password; never use this for real users.
/// </summary>
public static class DemoSeed
{
    public const string ManagerEmail = "manager@veritrace.app";
    public const string AnalystEmail = "analyst@veritrace.app";
    public const string QaEmail = "qa@veritrace.app";
    public static readonly string[] Emails = [ManagerEmail, AnalystEmail, QaEmail];

    public static async Task RunAsync(AppDbContext db, string password)
    {
        if (await db.Users.AnyAsync(u => u.Email == ManagerEmail)) return;

        var hash = PasswordHasher.Hash(password);
        var pm = new User { Name = "Demo Manager", Email = ManagerEmail, PasswordHash = hash };
        var ba = new User { Name = "Demo Analyst", Email = AnalystEmail, PasswordHash = hash };
        var qa = new User { Name = "Demo QA", Email = QaEmail, PasswordHash = hash };
        db.Users.AddRange(pm, ba, qa);

        var project = new Project { Name = "Library System", Description = "Demo project: lending books to members." };
        db.Projects.Add(project);
        db.ProjectMembers.AddRange(
            new ProjectMember { ProjectId = project.Id, UserId = pm.Id, Role = Role.Manager },
            new ProjectMember { ProjectId = project.Id, UserId = ba.Id, Role = Role.Analyst },
            new ProjectMember { ProjectId = project.Id, UserId = qa.Id, Role = Role.QA });

        Epic Epic(string name, Priority p) { var e = new Epic { ProjectId = project.Id, Name = name, Priority = p }; db.Epics.Add(e); return e; }
        Requirement Req(Epic e, string title, string criteria, Priority p, Sprint? s = null)
        {
            var r = new Requirement { EpicId = e.Id, Number = ++project.RequirementSeq, Title = title, AcceptanceCriteria = criteria, Priority = p, SprintId = s?.Id };
            db.Requirements.Add(r); return r;
        }

        var borrowing = Epic("Borrowing", Priority.High);
        var accounts = Epic("Member accounts", Priority.Medium);
        var catalogue = Epic("Catalogue", Priority.Low);

        var sprint1 = new Sprint { ProjectId = project.Id, Name = "Sprint 1", Goal = "Members can borrow and return books",
            StartDate = DateOnly.FromDateTime(DateTime.Today.AddDays(-7)), EndDate = DateOnly.FromDateTime(DateTime.Today.AddDays(7)), State = SprintState.Active };
        var sprint2 = new Sprint { ProjectId = project.Id, Name = "Sprint 2", Goal = "Accounts and search", State = SprintState.Planned };
        db.Sprints.AddRange(sprint1, sprint2);

        var borrow = Req(borrowing, "A member can borrow an available book", "The book is marked borrowed and appears in My loans.", Priority.High, sprint1);
        var ret = Req(borrowing, "A member can return a book", "The book becomes available again.", Priority.High, sprint1);
        var limit = Req(borrowing, "A member cannot borrow more than 5 books", "The 6th borrow is refused with a clear message.", Priority.Medium, sprint1);
        var register = Req(accounts, "A visitor can register", "A new account can sign in right after registering.", Priority.Medium, sprint2);
        var reset = Req(accounts, "A member can reset a password", "A reset link arrives by email and works once.", Priority.Low, sprint2);
        var search = Req(catalogue, "A member can search the catalogue", "Results match title and author.", Priority.Medium);
        var fines = Req(catalogue, "Late returns show a fine", "The fine appears in My loans.", Priority.Low);

        TestCase Test(string title, params (string action, string expected)[] steps)
        {
            var t = new TestCase { ProjectId = project.Id, Number = ++project.TestSeq, Title = title };
            var i = 1;
            foreach (var (a, e) in steps) t.Steps.Add(new TestStep { Order = i++, Action = a, Expected = e });
            db.TestCases.Add(t); return t;
        }
        void Cover(TestCase t, params Requirement[] rs) { foreach (var r in rs) t.Requirements.Add(r); }

        var tBorrow = Test("Borrow an available book",
            ("Open the catalogue", "Books are listed"), ("Click Borrow on an available book", "The book is marked borrowed"), ("Open My loans", "The book is listed"));
        var tReturn = Test("Return a borrowed book",
            ("Open My loans", "The borrowed book is listed"), ("Click Return", "The book is removed from My loans"), ("Open the catalogue", "The book is available again"));
        var tLimit = Test("Borrow limit of 5",
            ("Borrow five books", "All five succeed"), ("Borrow a sixth book", "A refusal message is shown"));
        var tLoans = Test("My loans page lists current loans",
            ("Borrow a book", "Success message"), ("Open My loans", "The loan is listed with its due date"));
        var tRegister = Test("Register and sign in",
            ("Open the registration form and submit valid data", "The account is created"), ("Sign in with the new account", "The member home page opens"));
        Cover(tBorrow, borrow); Cover(tReturn, ret); Cover(tLimit, limit);
        Cover(tLoans, borrow, ret);               // one test covering two requirements
        Cover(tRegister, register);
        // search, reset and fines have no test yet: they show up as gaps on the overview

        void Run(TestCase t, User by, DateTime when, params StepOutcome[] outcomes)
        {
            var run = new TestRun { TestCaseId = t.Id, ExecutedByUserId = by.Id, ExecutedAt = when };
            for (var i = 0; i < outcomes.Length; i++)
                run.Results.Add(new StepResult { TestStepId = t.Steps[i].Id, Outcome = outcomes[i], Note = outcomes[i] == StepOutcome.Failed ? "Refusal message not shown" : "" });
            db.TestRuns.Add(run);
        }
        var now = DateTime.UtcNow;
        Run(tBorrow, qa, now.AddDays(-2), StepOutcome.Passed, StepOutcome.Failed, StepOutcome.NotRun);   // earlier failure ...
        Run(tBorrow, qa, now.AddDays(-1), StepOutcome.Passed, StepOutcome.Passed, StepOutcome.Passed);   // ... fixed: passed
        Run(tReturn, qa, now.AddHours(-20), StepOutcome.Passed, StepOutcome.Passed, StepOutcome.Passed);
        Run(tLimit, qa, now.AddHours(-3), StepOutcome.Passed, StepOutcome.Failed);                        // failed: requirement fails
        Run(tLoans, qa, now.AddHours(-2), StepOutcome.Passed, StepOutcome.Passed);
        // tRegister is never run: that requirement stays "waiting for tests"

        await db.SaveChangesAsync();
    }
}
