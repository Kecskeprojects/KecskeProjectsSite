using Backend.Tools;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Service;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using System.Security.Claims;

namespace Backend.Authentication;

public class AuthorizationCookieManager(AccountService accountService)
{
    private readonly AccountService accountService = accountService;

    public async Task<LoggedInAccount?> SignIn(HttpContext httpContext, string username, string password)
    {
        LoggedInAccount? account = await accountService.ValidateLoginAsync(username, password);

        if (account is null)
        {
            return null;
        }

        ClaimsPrincipal principal = ClaimsPrincipalTools.CreateAccountClaimsPrincipal(account);

        await httpContext.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, principal);

        return ClaimsPrincipalTools.GetLoggedInAccount(principal);
    }

    public async Task SignOut(HttpContext httpContext)
    {
        await httpContext.SignOutAsync();
    }
}
