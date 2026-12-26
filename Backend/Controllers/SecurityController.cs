using Backend.ApiServices;
using Backend.Communication.Outgoing;
using Backend.Controllers.Base;
using Backend.CustomAttributes;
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
        return ContentResult(new RDPWhitelistData
        {
            OwnAddress = GetCallerAddress(),
            Addresses = await service.GetRDPWhitelist(),
        });
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpPost]
    public async Task<IActionResult> AddToRDPWhitelist([FromQuery] string? address)
    {
        await service.AddToRDPWhitelist(LoggedInAccount!.AccountId, address?.Trim() ?? GetCallerAddress());
        return MessageResult("Firewall rule updated successfully.");
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpDelete]
    public async Task<IActionResult> RemoveFromRDPWhitelist([FromQuery] string address)
    {
        await service.RemoveFromRDPWhitelist(address);
        return MessageResult($"{address} is no longer allowed.");
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpGet]
    public async Task<IActionResult> GetServerBlocklist()
    {
        return ContentResult(await service.GetServerBlocklist());
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpPost]
    public async Task<IActionResult> AddToServerBlocklist([FromQuery] string address, [FromQuery] int? rejectedAccountId)
    {
        address = address.Trim();
        await service.AddToServerBlocklist(LoggedInAccount!.AccountId, address, GetCallerAddress(), rejectedAccountId);
        return MessageResult($"{address} is blocked.");
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpDelete]
    public async Task<IActionResult> RemoveFromServerBlocklist([FromQuery] string address)
    {
        await service.RemoveFromServerBlocklist(address);
        return MessageResult($"{address} is no longer blocked.");
    }
}
