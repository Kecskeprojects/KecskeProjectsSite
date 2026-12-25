using Backend.Constants;
using DatabaseORM.Communication.Resource;
using Microsoft.AspNetCore.Authentication.Cookies;
using System.Security.Claims;

namespace Backend.Tools;

public static class ClaimsPrincipalTools
{
    public static ClaimsPrincipal CreateAccountClaimsPrincipal(LoggedInAccount account)
    {
        List<Claim> claims =
        [
            new Claim(ClaimTypes.NameIdentifier, account.AccountId.ToString(), ClaimValueTypes.String),
            new Claim(ClaimTypes.Name, account.UserName, ClaimValueTypes.String),
            new Claim(AuthenticationConstants.PasswordMarkClaim, account.PasswordMark, ClaimValueTypes.String),
        ];

        foreach (string role in account.Roles)
        {
            claims.Add(new Claim(ClaimTypes.Role, role, ClaimValueTypes.String));
        }

        ClaimsIdentity identity = new(claims, CookieAuthenticationDefaults.AuthenticationScheme);
        ClaimsPrincipal principal = new(identity);

        return principal;
    }

    public static LoggedInAccount? GetLoggedInAccount(ClaimsPrincipal principal)
    {
        if (principal.Identity is not ClaimsIdentity identity || !identity.IsAuthenticated)
        {
            return null;
        }

        int accountId = int.TryParse(identity.FindFirst(ClaimTypes.NameIdentifier)?.Value, out int id) ? id : 0;
        return new LoggedInAccount
        {
            AccountId = accountId,
            UserName = identity.FindFirst(ClaimTypes.Name)?.Value ?? "Voldemort",
            Roles = identity.FindAll(ClaimTypes.Role).Select(x => x.Value).ToList(),
            PasswordMark = identity.FindFirst(AuthenticationConstants.PasswordMarkClaim)?.Value ?? ""
        };
    }

    public static string DescribeCaller(HttpContext httpContext)
    {
        LoggedInAccount? account = GetLoggedInAccount(httpContext.User);
        string address = httpContext.Connection.RemoteIpAddress?.ToString() ?? "an unknown address";
        return account is null
            ? $"someone not logged in at {address}"
            : $"'{account.UserName}' (account {account.AccountId}) at {address}";
    }
}
