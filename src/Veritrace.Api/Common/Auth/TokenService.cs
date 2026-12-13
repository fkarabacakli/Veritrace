using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;
using Veritrace.Api.Domain;

namespace Veritrace.Api.Common.Auth;

/// <summary>Issues and validates the session JWT (HS256). One long-lived token, no refresh token.</summary>
public class TokenService(string secret)
{
    public const string CookieName = "veritrace_session";
    public static readonly TimeSpan Lifetime = TimeSpan.FromDays(7);
    const string Issuer = "veritrace";

    SymmetricSecurityKey Key => new(Encoding.UTF8.GetBytes(secret));

    public string Create(User user, DateTime? now = null)
    {
        var issued = now ?? DateTime.UtcNow;
        var token = new JwtSecurityToken(Issuer, Issuer,
            [new Claim("sub", user.Id.ToString()), new Claim("name", user.Name), new Claim("email", user.Email)],
            issued, issued + Lifetime, new SigningCredentials(Key, SecurityAlgorithms.HmacSha256));
        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    public TokenValidationParameters Parameters => new()
    {
        ValidIssuer = Issuer,
        ValidAudience = Issuer,
        IssuerSigningKey = Key,
        ValidateIssuerSigningKey = true,
        ClockSkew = TimeSpan.FromMinutes(1),
    };
}
