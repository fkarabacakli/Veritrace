using Veritrace.Api.Common.Auth;
using Veritrace.Api.Domain;

namespace Veritrace.Tests;

public class PasswordHasherTests
{
    [Fact] public void Correct_password_verifies() =>
        Assert.True(PasswordHasher.Verify("s3cret-pass", PasswordHasher.Hash("s3cret-pass")));

    [Fact] public void Wrong_password_fails() =>
        Assert.False(PasswordHasher.Verify("other", PasswordHasher.Hash("s3cret-pass")));

    [Fact] public void Same_password_gets_different_hashes() =>
        Assert.NotEqual(PasswordHasher.Hash("same"), PasswordHasher.Hash("same"));

    [Theory] [InlineData("")] [InlineData("garbage")] [InlineData("v1.x.y.z")]
    public void Malformed_hash_fails_closed(string stored) =>
        Assert.False(PasswordHasher.Verify("anything", stored));
}

public class PermissionsTests
{
    [Theory]
    [InlineData(Role.Manager, Perm.ManageProject, true)]
    [InlineData(Role.Manager, Perm.WriteRequirements, true)]
    [InlineData(Role.Manager, Perm.RunTests, true)]
    [InlineData(Role.Analyst, Perm.WriteRequirements, true)]
    [InlineData(Role.Analyst, Perm.RunTests, false)]
    [InlineData(Role.Analyst, Perm.ManageSprints, false)]
    [InlineData(Role.QA, Perm.WriteTests, true)]
    [InlineData(Role.QA, Perm.RunTests, true)]
    [InlineData(Role.QA, Perm.WriteRequirements, false)] // QA cannot delete a requirement
    [InlineData(Role.QA, Perm.ManageEpics, false)]
    [InlineData(Role.QA, Perm.ManageMembers, false)]
    [InlineData(Role.QA, Perm.Read, true)]
    [InlineData(Role.Analyst, Perm.Read, true)]
    public void Matrix(Role role, Perm perm, bool allowed) => Assert.Equal(allowed, Permissions.Allows(role, perm));
}

public class TokenServiceTests
{
    static readonly User U = new() { Email = "a@b.co", Name = "A", PasswordHash = "x" };

    [Fact] public void Token_validates_with_same_secret()
    {
        var svc = new TokenService(new string('k', 48));
        var jwt = svc.Create(U);
        var result = new System.IdentityModel.Tokens.Jwt.JwtSecurityTokenHandler { MapInboundClaims = false }
            .ValidateToken(jwt, svc.Parameters, out _);
        Assert.Equal(U.Id.ToString(), result.FindFirst("sub")!.Value);
    }

    [Fact] public void Token_from_other_secret_is_rejected()
    {
        var jwt = new TokenService(new string('a', 48)).Create(U);
        var other = new TokenService(new string('b', 48));
        Assert.ThrowsAny<Exception>(() => new System.IdentityModel.Tokens.Jwt.JwtSecurityTokenHandler()
            .ValidateToken(jwt, other.Parameters, out _));
    }

    [Fact] public void Expired_token_is_rejected()
    {
        var svc = new TokenService(new string('k', 48));
        var jwt = svc.Create(U, DateTime.UtcNow - TimeSpan.FromDays(8));
        Assert.ThrowsAny<Exception>(() => new System.IdentityModel.Tokens.Jwt.JwtSecurityTokenHandler()
            .ValidateToken(jwt, svc.Parameters, out _));
    }
}
