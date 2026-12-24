using Backend.Communication.Outgoing;
using Backend.Tools;
using DatabaseORM.Communication.Resource;
using Microsoft.AspNetCore.Mvc;
using System.Net;

namespace Backend.Controllers.Base;

public class ApiControllerBase<TService>(ILogger logger, TService mainService) : ControllerBase
{
    protected readonly TService service = mainService;
    protected ILogger Logger { get; } = logger;
    protected LoggedInAccount? LoggedInAccount => ClaimsPrincipalTools.GetLoggedInAccount(HttpContext.User);

    [NonAction]
    protected IActionResult ContentResult<T>(T content)
    {
        return Ok(new GenericResponse<T>(content));
    }

    [NonAction]
    protected IActionResult MessageResult(string message)
    {
        return Ok(new GenericResponse(message));
    }

    [NonAction]
    protected IActionResult ErrorResult(int statusCode, string error)
    {
        Logger.LogError($"An error occurred: {error}\nWith status code: {statusCode}\nWith request path: {HttpContext.Request.Path}");
        return StatusCode(statusCode, new GenericResponse(error, isError: true));
    }

    [NonAction]
    protected string? GetCallerAddress()
    {
        // Behind a dual-stack listener an IPv4 client shows up as an IPv4-mapped IPv6 address (::ffff:1.2.3.4)
        IPAddress? address = HttpContext.Connection.RemoteIpAddress;
        return address is { IsIPv4MappedToIPv6: true } ? address.MapToIPv4().ToString() : address?.ToString();
    }
}
