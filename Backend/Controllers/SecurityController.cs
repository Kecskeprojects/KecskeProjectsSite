using Backend.ApiServices;
using Backend.Communication.Outgoing;
using Backend.Controllers.Base;
using Backend.CustomAttributes;
using Backend.Tools;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers;

[ApiController]
[ErrorLoggingFilter]
[Route("[controller]/[action]")]
public class SecurityController(
    ILogger<SecurityController> logger,
    FirewallApiService firewallApiService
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
    public async Task<IActionResult> AddToRDPWhitelist([FromQuery] string? address)
    {
        await service.AddToRDPWhitelistAsync(LoggedInAccount!.AccountId, address, GetCallerAddress());
        Logger.LogInformation($"{address ?? GetCallerAddress()} was added to the RDP whitelist by {ClaimsPrincipalTools.DescribeCaller(HttpContext)}");
        return MessageResult("Firewall rule updated successfully.");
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
        return MessageResult("The address is blocked.");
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
