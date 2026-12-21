using Backend.Communication.Outgoing;
using Backend.Tools;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using System.Text.Json;

namespace Backend.Authentication;

public sealed class CustomCookieAuthenticationEvents(ILogger<CustomCookieAuthenticationEvents> logger) : CookieAuthenticationEvents
{
    private static readonly JsonSerializerOptions defaultJsonSerializeOption = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        WriteIndented = true
    };

    public override async Task RedirectToAccessDenied(RedirectContext<CookieAuthenticationOptions> context)
    {
        ArgumentNullException.ThrowIfNull(context);

        // Not on a 401: the frontend asks for the logged-in account on every page load, logged in or not
        logger.LogWarning(
            "Refused a request without the role it needs: {Method} {Path}\nFrom: {Caller}",
            context.Request.Method,
            context.Request.Path,
            ClaimsPrincipalTools.DescribeCaller(context.HttpContext));

        GenericResponse error = new("You do not have the right roles for this page!", isError: true);
        context.Response.ContentType = "application/json";
        context.Response.StatusCode = StatusCodes.Status403Forbidden;

        await context.Response.WriteAsync(JsonSerializer.Serialize(error, defaultJsonSerializeOption));
    }

    public override async Task RedirectToLogin(RedirectContext<CookieAuthenticationOptions> context)
    {
        ArgumentNullException.ThrowIfNull(context);

        GenericResponse error = new("You are not logged in!", isError: true);
        context.Response.ContentType = "application/json";
        context.Response.StatusCode = StatusCodes.Status401Unauthorized;

        await context.Response.WriteAsync(JsonSerializer.Serialize(error, defaultJsonSerializeOption));
    }
}
