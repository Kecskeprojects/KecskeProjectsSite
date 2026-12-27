using Backend.ApiServices;
using Backend.Communication.Outgoing;
using Backend.Constants;
using Backend.Controllers.Base;
using Backend.CustomAttributes;
using DatabaseORM.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Net.Http.Headers;

namespace Backend.Controllers;

[ApiController]
[ErrorLoggingFilter]
[Route("[controller]/[action]")]
public class FundController(
    ILogger<FundController> logger,
    FundService fundService
    ) : ApiControllerBase<FundService>(logger, fundService)
{
    // Only for an admin: OTP allows no more than personal use of its data
    [Authorize(Roles = RoleConstants.Admin)]
    [HttpGet]
    public async Task<IActionResult> CompareFunds()
    {
        FundComparisonData comparison = await service.CompareFundsAsync(HttpContext.RequestAborted);

        Response.GetTypedHeaders().CacheControl = new CacheControlHeaderValue { Private = true, MaxAge = FundConstants.BrowserCacheAge };
        return ContentResult(comparison);
    }
}
