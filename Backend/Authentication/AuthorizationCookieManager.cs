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

    // The cookie keeps the roles of its login. Null, and logged out, if the account isn't approved any more
    public async Task<LoggedInAccount?> RefreshRoles(HttpContext httpContext, LoggedInAccount loggedInAccount)
    {
        LoggedInAccount? account = await accountService.GetApprovedAccountAsync(loggedInAccount.AccountId);

        if (account is null)
        {
            await SignOut(httpContext);
            return null;
        }

        if (!account.Roles.ToHashSet().SetEquals(loggedInAccount.Roles))
        {
            // With the properties it had, so the login ends when it would have
            AuthenticateResult login = await httpContext.AuthenticateAsync();
            await httpContext.SignInAsync(
                CookieAuthenticationDefaults.AuthenticationScheme,
                ClaimsPrincipalTools.CreateAccountClaimsPrincipal(account),
                login.Properties);
        }

        return account;
    }

    public async Task SignOut(HttpContext httpContext)
    {
        await httpContext.SignOutAsync();
    }
}
