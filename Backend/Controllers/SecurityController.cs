using Backend.ApiServices;
using Backend.Controllers.Base;
using Backend.CustomAttributes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Net;
using System.Runtime.Versioning;

namespace Backend.Controllers;

[ApiController]
[ErrorLoggingFilter]
[Route("api/[controller]/[action]")]
[SupportedOSPlatform("windows")]
public class SecurityController(
    ILogger<SecurityController> logger,
    FirewallApiService firewallApiService
    ) : ApiControllerBase<FirewallApiService>(logger, firewallApiService)
{
    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<IActionResult> AddAddressToRule([FromQuery] string? address)
    {
        // Behind a dual-stack listener an IPv4 client shows up as an IPv4-mapped IPv6 address (::ffff:1.2.3.4)
        IPAddress? remoteAddress = HttpContext.Connection.RemoteIpAddress;
        if (remoteAddress is { IsIPv4MappedToIPv6: true })
        {
            remoteAddress = remoteAddress.MapToIPv4();
        }

        address = address?.Trim() ?? remoteAddress?.ToString();

        if (string.IsNullOrWhiteSpace(address))
        {
            return ErrorResult(StatusCodes.Status400BadRequest, "IP address cannot be determined!");
        }

        bool success = await service.AddRDPRule(LoggedInAccount!.AccountId, address);

        return success
            ? MessageResult("Firewall rule updated successfully.")
            : ErrorResult(StatusCodes.Status500InternalServerError, "Failed to update firewall rule.");
    }
}
