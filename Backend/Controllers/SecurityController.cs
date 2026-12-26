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
    public async Task<IActionResult> GetWhitelist()
    {
        return ContentResult(new WhitelistData
        {
            OwnAddress = GetCallerAddress(),
            Addresses = await service.GetWhitelist(),
        });
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpPost]
    public async Task<IActionResult> AddToWhitelist([FromQuery] string? address)
    {
        address = address?.Trim() ?? GetCallerAddress();

        if (string.IsNullOrWhiteSpace(address))
        {
            return ErrorResult(StatusCodes.Status400BadRequest, "IP address cannot be determined!");
        }

        await service.AddRDPRule(LoggedInAccount!.AccountId, address);
        return MessageResult("Firewall rule updated successfully.");
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpDelete]
    public async Task<IActionResult> RemoveFromWhitelist([FromQuery] string address)
    {
        await service.RemoveRDPRule(address);
        return MessageResult($"{address} is no longer allowed.");
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpGet]
    public async Task<IActionResult> GetBlocklist()
    {
        return ContentResult(await service.GetBlocklist());
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpPost]
    public async Task<IActionResult> AddToBlocklist([FromQuery] string address, [FromQuery] int? rejectedAccountId)
    {
        address = address.Trim();
        await service.BlockAddress(LoggedInAccount!.AccountId, address, GetCallerAddress(), rejectedAccountId);
        return MessageResult($"{address} is blocked.");
    }

    [Authorize(Roles = RoleConstants.Admin)]
    [HttpDelete]
    public async Task<IActionResult> RemoveFromBlocklist([FromQuery] string address)
    {
        await service.UnblockAddress(address);
        return MessageResult($"{address} is no longer blocked.");
    }
}
