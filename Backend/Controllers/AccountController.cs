using Backend.Authentication;
using Backend.Communication.Incoming;
using Backend.Constants;
using Backend.Controllers.Base;
using Backend.CustomAttributes;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Constants;
using DatabaseORM.Interface.Service;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Backend.Controllers;

[ApiController]
[ErrorLoggingFilter]
[Route("[controller]/[action]")]
[EnableRateLimiting(RateLimitPolicies.Authentication)]
public class AccountController(
    IAccountService accountService,
    AuthorizationCookieManager AccountManager,
    ILogger<AccountController> logger
    ) : ApiControllerBase<IAccountService>(logger, accountService)
{
    [Authorize]
    [HttpGet]
    [DisableRateLimiting]
    public async Task<IActionResult> GetLoggedInAccount()
    {
        LoggedInAccount? account = await AccountManager.RefreshRoles(HttpContext, LoggedInAccount!);
        return account != null
            ? ContentResult(account)
            : ErrorResult(StatusCodes.Status401Unauthorized, "You are not logged in!");
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpGet]
    [DisableRateLimiting]
    public async Task<IActionResult> GetUsers()
    {
        List<AccountResource> users = await service.GetUsersAsync();
        return ContentResult(users);
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpPut("{accountId}")]
    [DisableRateLimiting]
    public async Task<IActionResult> UpdateAccount([FromRoute] int accountId, [FromForm] UpdateAccountData form)
    {
        // Whoever takes their own Admin role or approval couldn't give it back
        if (accountId == LoggedInAccount!.AccountId)
        {
            return ErrorResult(StatusCodes.Status400BadRequest, "You can't change your own account here.");
        }

        await service.UpdateAccountAsync(accountId, form.RegistrationStatus, form.Roles);
        return MessageResult("The account has been saved.");
    }

    [HttpPost]
    public async Task<IActionResult> Register([FromForm] RegisterData form)
    {
        string secretKey = await service.RegisterAsync(form.UserName, form.Password, GetCallerAddress());
        return ContentResult(secretKey);
    }

    [HttpPost]
    public async Task<IActionResult> Login([FromForm] LoginData form)
    {
        LoggedInAccount? account = await AccountManager.SignIn(HttpContext, form.UserName, form.Password, form.RememberMe);
        if (account != null)
        {
            await service.UpdateLastLoginAsync(account.AccountId);

            Logger.LogInformation($"Account {account.UserName} logged in successfully.");
            return ContentResult(account);
        }

        return ErrorResult(StatusCodes.Status401Unauthorized, "Username or Password incorrect!");
    }

    [HttpPost]
    [DisableRateLimiting]
    public async Task<IActionResult> Logout()
    {
        Logger.LogInformation($"Account {LoggedInAccount?.UserName} is logging out.");
        await AccountManager.SignOut(HttpContext);

        return MessageResult("You have been logged out!");
    }

    [HttpPut]
    public async Task<IActionResult> ResetPassword([FromForm] ResetPasswordData form)
    {
        await service.ResetPasswordAsync(form.UserName, form.SecretKey, form.Password);
        return MessageResult("Your password has been reset!");
    }

    [Authorize]
    [HttpPut]
    public async Task<IActionResult> ChangePassword([FromForm] ChangePasswordData form)
    {
        await service.ChangePasswordAsync(LoggedInAccount!.AccountId, form.CurrentPassword, form.NewPassword);
        return MessageResult("Your password has been changed!");
    }

    [Authorize]
    [HttpPut]
    public async Task<IActionResult> GenerateOwnSecretKey([FromForm] GenerateOwnSecretKeyData form)
    {
        string secretKey = await service.GenerateOwnSecretKeyAsync(LoggedInAccount!.AccountId, form.Password);
        return ContentResult(secretKey);
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpPut("{accountId}")]
    [DisableRateLimiting]
    public async Task<IActionResult> GenerateNewSecretKey([FromRoute] int accountId)
    {
        // Their own one takes the password, or a browser left logged in would be enough to take the account over
        if (accountId == LoggedInAccount!.AccountId)
        {
            return ErrorResult(StatusCodes.Status400BadRequest, "You can't change your own account here.");
        }

        string secretKey = await service.GenerateNewSecretKeyAsync(accountId);
        return ContentResult(secretKey);
    }
}
