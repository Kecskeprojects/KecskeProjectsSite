using Backend.Communication.Outgoing;
using Backend.Tools;
using Microsoft.AspNetCore.Antiforgery;

namespace Backend.Middleware;

// Another site never gets the login cookie sent, but could still register, log in or sign out in a visitor's browser
public class CrossSiteRequestMiddleware(RequestDelegate next, ICsrfProtection csrfProtection, ILogger<CrossSiteRequestMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        CsrfProtectionResult result = await csrfProtection.ValidateAsync(context);
        if (result.IsAllowed)
        {
            await next(context);
            return;
        }

        // Debug, as anybody can send these without limit
        logger.LogDebug($"Refused a request that another site started: {context.Request.Method} {context.Request.Path} from {ClaimsPrincipalTools.GetCallerAddress(context)}");

        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        await context.Response.WriteAsJsonAsync(new GenericResponse("This request came from another site.", isError: true));
    }
}
