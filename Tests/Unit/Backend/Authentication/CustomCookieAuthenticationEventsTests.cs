using Backend.Authentication;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging.Abstractions;
using System.Text.Json;

namespace Tests.Unit.Backend.Authentication;

// An API has no login page to redirect to: the frontend reads the status code (401 sends it to its own login page, 403 only
// shows the error) and the GenericResponse body
public class CustomCookieAuthenticationEventsTests
{
    [Fact]
    public async Task RedirectToLogin_NotLoggedIn_Answers401WithAJsonErrorInsteadOfARedirect()
    {
        DefaultHttpContext httpContext = NewHttpContext();

        await NewEvents().RedirectToLogin(RedirectContextFor(httpContext));

        Assert.Equal(StatusCodes.Status401Unauthorized, httpContext.Response.StatusCode);
        AssertJsonError("You are not logged in!", httpContext);
    }

    [Fact]
    public async Task RedirectToAccessDenied_MissingRole_Answers403WithAJsonErrorInsteadOfARedirect()
    {
        DefaultHttpContext httpContext = NewHttpContext();

        await NewEvents().RedirectToAccessDenied(RedirectContextFor(httpContext));

        Assert.Equal(StatusCodes.Status403Forbidden, httpContext.Response.StatusCode);
        AssertJsonError("You do not have the right roles for this page!", httpContext);
    }

    private static CustomCookieAuthenticationEvents NewEvents()
    {
        return new CustomCookieAuthenticationEvents(NullLogger<CustomCookieAuthenticationEvents>.Instance);
    }

    private static DefaultHttpContext NewHttpContext()
    {
        DefaultHttpContext httpContext = new();
        httpContext.Response.Body = new MemoryStream();
        return httpContext;
    }

    private static RedirectContext<CookieAuthenticationOptions> RedirectContextFor(HttpContext httpContext)
    {
        AuthenticationScheme scheme = new(CookieAuthenticationDefaults.AuthenticationScheme, null, typeof(CookieAuthenticationHandler));
        return new RedirectContext<CookieAuthenticationOptions>(
            httpContext,
            scheme,
            new CookieAuthenticationOptions(),
            new AuthenticationProperties(),
            "/Account/Login?ReturnUrl=%2F");
    }

    // The body is the GenericResponse the frontend reads as ResponseObject: camelCase, with the text in "error"
    private static void AssertJsonError(string expectedError, HttpContext httpContext)
    {
        Assert.Equal("application/json", httpContext.Response.ContentType);
        Assert.False(httpContext.Response.Headers.ContainsKey("Location"));

        httpContext.Response.Body.Position = 0;
        using JsonDocument body = JsonDocument.Parse(httpContext.Response.Body);
        Assert.Equal(expectedError, body.RootElement.GetProperty("error").GetString());
        Assert.Equal(JsonValueKind.Null, body.RootElement.GetProperty("message").ValueKind);
    }
}
