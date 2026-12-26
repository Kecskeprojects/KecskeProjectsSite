using Backend.Communication.Outgoing;
using Backend.Tools;
using DatabaseORM.Communication.Resource;
using Microsoft.AspNetCore.Mvc;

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
    protected string GetCallerAddress()
    {
        return ClaimsPrincipalTools.GetCallerAddress(HttpContext);
    }
}
