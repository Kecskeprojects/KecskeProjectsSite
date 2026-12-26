using Backend.Communication.Outgoing;
using Backend.Tools;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Interface.Service;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;

namespace Backend.Authentication;

public sealed class CustomCookieAuthenticationEvents(
    IAccountService accountService,
    ILogger<CustomCookieAuthenticationEvents> logger
    ) : CookieAuthenticationEvents
{
    // The cookie is days old: a rejection or a changed password ends the login, and the roles are the account's present ones
    public override async Task ValidatePrincipal(CookieValidatePrincipalContext context)
    {
        ArgumentNullException.ThrowIfNull(context);

        LoggedInAccount login = ClaimsPrincipalTools.GetLoggedInAccount(context.Principal!)!;
        LoggedInAccount? account = await accountService.GetApprovedAccountAsync(login.AccountId);
        if (account?.PasswordMark == login.PasswordMark)
        {
            context.ReplacePrincipal(ClaimsPrincipalTools.CreateAccountClaimsPrincipal(account));
        }
        else
        {
            // Without deleting the cookie: just after a password change, that could delete the new one
            context.RejectPrincipal();
        }
    }

    public override async Task RedirectToAccessDenied(RedirectContext<CookieAuthenticationOptions> context)
    {
        ArgumentNullException.ThrowIfNull(context);

        // Not on a 401: the frontend asks for the logged-in account on every page load
        string caller = ClaimsPrincipalTools.DescribeCaller(context.HttpContext);
        logger.LogWarning($"Refused a request without the role it needs: {context.Request.Method} {context.Request.Path}\nFrom: {caller}");

        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        await context.Response.WriteAsJsonAsync(new GenericResponse("You do not have the right roles for this page!", isError: true));
    }

    public override async Task RedirectToLogin(RedirectContext<CookieAuthenticationOptions> context)
    {
        ArgumentNullException.ThrowIfNull(context);

        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
        await context.Response.WriteAsJsonAsync(new GenericResponse("You are not logged in!", isError: true));
    }
}
