using Backend.ApiServices;
using Backend.Communication.Incoming;
using Backend.Communication.Outgoing;
using Backend.Constants;
using Backend.Controllers.Base;
using Backend.CustomAttributes;
using Backend.Tools;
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
public class SecurityController(
    ILogger<SecurityController> logger,
    FirewallApiService firewallApiService,
    IAccountService accountService
    ) : ApiControllerBase<FirewallApiService>(logger, firewallApiService)
{
    [Authorize(Roles = RoleConstants.Admin)]
    [HttpGet]
    public async Task<IActionResult> GetRDPWhitelist()
    {
        RDPWhitelistData whitelist = await service.GetRDPWhitelistAsync(GetCallerAddress());
        return ContentResult(whitelist);
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpPost]
    [EnableRateLimiting(RateLimitPolicies.Authentication)]
    public async Task<IActionResult> AddToRDPWhitelist([FromForm] AddToRDPWhitelistData form)
    {
        // So an admin's login in the wrong hands isn't enough to open the server
        await accountService.ThrowIfWrongPasswordAsync(LoggedInAccount!.AccountId, form.CurrentPassword);
        await service.AddToRDPWhitelistAsync(LoggedInAccount!.AccountId, form.Address, GetCallerAddress());
        Logger.LogInformation($"{form.Address ?? GetCallerAddress()} was added to the RDP whitelist by {ClaimsPrincipalTools.DescribeCaller(HttpContext)}");
        return MessageResult("The address will be allowed in a few seconds.");
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpDelete]
    public async Task<IActionResult> RemoveFromRDPWhitelist([FromQuery] string address)
    {
        await service.RemoveFromRDPWhitelistAsync(address);
        Logger.LogInformation($"{address} was removed from the RDP whitelist by {ClaimsPrincipalTools.DescribeCaller(HttpContext)}");
        return MessageResult($"{address} is no longer allowed.");
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpGet]
    public async Task<IActionResult> GetServerBlocklist()
    {
        List<BlockedIpAddressResource> addresses = await service.GetServerBlocklistAsync();
        return ContentResult(addresses);
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpPost]
    public async Task<IActionResult> AddToServerBlocklist([FromQuery] string address, [FromQuery] int? rejectedAccountId)
    {
        await service.AddToServerBlocklistAsync(LoggedInAccount!.AccountId, address, GetCallerAddress(), rejectedAccountId);
        Logger.LogInformation($"{address} was added to the server blocklist by {ClaimsPrincipalTools.DescribeCaller(HttpContext)}");
        return MessageResult("The address will be blocked in a few seconds.");
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpDelete]
    public async Task<IActionResult> RemoveFromServerBlocklist([FromQuery] string address)
    {
        await service.RemoveFromServerBlocklistAsync(address);
        Logger.LogInformation($"{address} was removed from the server blocklist by {ClaimsPrincipalTools.DescribeCaller(HttpContext)}");
        return MessageResult($"{address} is no longer blocked.");
    }
}
