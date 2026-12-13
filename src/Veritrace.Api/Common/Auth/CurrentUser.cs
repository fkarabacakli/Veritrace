using System.Security.Claims;

namespace Veritrace.Api.Common.Auth;

public static class CurrentUser
{
    public static Guid? Id(this ClaimsPrincipal user) =>
        Guid.TryParse(user.FindFirst("sub")?.Value, out var id) ? id : null;
}
