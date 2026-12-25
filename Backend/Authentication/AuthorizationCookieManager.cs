using Backend.Tools;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Interface.Service;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using System.Security.Claims;

namespace Backend.Authentication;

public class AuthorizationCookieManager(IAccountService accountService)
{
    private readonly IAccountService accountService = accountService;

    // rememberMe makes the cookie outlive the browser session; the login slides either way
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

    // Keeps this login after a changed password, which ends the others. With the properties it had, so it ends when it would have
    public async Task RenewLogin(HttpContext httpContext, int accountId)
    {
        LoggedInAccount? account = await accountService.GetApprovedAccountAsync(accountId);
        AuthenticateResult login = await httpContext.AuthenticateAsync();
        await httpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            ClaimsPrincipalTools.CreateAccountClaimsPrincipal(account!),
            login.Properties);
    }

    public async Task SignOut(HttpContext httpContext)
    {
        await httpContext.SignOutAsync();
    }
}
