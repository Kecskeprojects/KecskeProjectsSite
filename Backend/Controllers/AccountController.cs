using Backend.Authentication;
using Backend.Communication.Incoming;
using Backend.Communication.Internal;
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
[RequestSizeLimit(AuthenticationConstants.MaxRequestSize)]
public class AccountController(
    IAccountService accountService,
    AuthorizationCookieManager AccountManager,
    IConfiguration configuration,
    ILogger<AccountController> logger
    ) : ApiControllerBase<IAccountService>(logger, accountService)
{
    [Authorize]
    [HttpGet]
    [DisableRateLimiting]
    public IActionResult GetLoggedInAccount()
    {
        return ContentResult(LoggedInAccount);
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
        await service.UpdateAccountAsync(accountId, form.RegistrationStatus, form.Roles);
        return MessageResult("The account has been saved.");
    }

    [HttpPost]
    public async Task<IActionResult> Register([FromForm] RegisterData form)
    {
        // Before the name is looked up. The form's is never empty, so without one in the settings nobody can register
        if (form.RegistrationCode != configuration[ConfigurationKeys.RegistrationCodeKey])
        {
            throw new ApiException(StatusCodes.Status400BadRequest, "The registration code is incorrect.");
        }

        string secretKey = await service.RegisterAsync(form.UserName, form.Password, GetCallerAddress());
        return ContentResult(secretKey);
    }

    [HttpPost]
    public async Task<IActionResult> Login([FromForm] LoginData form)
    {
        LoggedInAccount account = await AccountManager.SignInAsync(HttpContext, form.UserName, form.Password, form.RememberMe)
            ?? throw new ApiException(StatusCodes.Status401Unauthorized, "Username or Password incorrect!");
        await service.UpdateLastLoginAsync(account.AccountId);

        Logger.LogInformation($"Account {account.UserName} logged in successfully.");
        return ContentResult(account);
    }

    [HttpPost]
    [DisableRateLimiting]
    public async Task<IActionResult> Logout()
    {
        Logger.LogInformation($"Account {LoggedInAccount?.UserName} is logging out.");
        await AccountManager.SignOutAsync(HttpContext);

        return MessageResult("You have been logged out!");
    }

    [HttpPut]
    public async Task<IActionResult> ResetPassword([FromForm] ResetPasswordData form)
    {
        string newSecretKey = await service.ResetPasswordAsync(form.UserName, form.SecretKey, form.Password);
        return ContentResult(newSecretKey);
    }

    [Authorize]
    [HttpPut]
    public async Task<IActionResult> ChangePassword([FromForm] ChangePasswordData form)
    {
        int accountId = LoggedInAccount!.AccountId;
        await service.ChangePasswordAsync(accountId, form.CurrentPasswordForChange, form.NewPassword);
        await AccountManager.RenewLoginAsync(HttpContext, accountId);
        return MessageResult("Your password has been changed!");
    }

    [Authorize]
    [HttpPut]
    public async Task<IActionResult> GenerateOwnSecretKey([FromForm] GenerateOwnSecretKeyData form)
    {
        string secretKey = await service.GenerateOwnSecretKeyAsync(LoggedInAccount!.AccountId, form.CurrentPasswordForSecretKey);
        return ContentResult(secretKey);
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpPut("{accountId}")]
    [DisableRateLimiting]
    public async Task<IActionResult> GenerateNewSecretKey([FromRoute] int accountId)
    {
        string secretKey = await service.GenerateNewSecretKeyAsync(accountId);
        return ContentResult(secretKey);
    }
}
