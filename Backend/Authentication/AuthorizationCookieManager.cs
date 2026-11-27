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

    // rememberMe makes the cookie persistent: it gets an expiry date and survives closing the browser. Otherwise it is a
    // browser-session cookie. The login slides either way, and a renewal keeps the choice
    public async Task<LoggedInAccount?> SignIn(HttpContext httpContext, string username, string password, bool rememberMe)
    {
        LoggedInAccount? account = await accountService.ValidateLoginAsync(username, password);

        if (account is null)
        {
            return null;
        }

        ClaimsPrincipal principal = ClaimsPrincipalTools.CreateAccountClaimsPrincipal(account);

        await httpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            principal,
            new AuthenticationProperties { IsPersistent = rememberMe });

        return ClaimsPrincipalTools.GetLoggedInAccount(principal);
    }

    public async Task SignOut(HttpContext httpContext)
    {
        await httpContext.SignOutAsync();
    }
}
