using Backend.Middleware;
using Microsoft.AspNetCore.Http;
using System.Runtime.Versioning;

namespace Tests.Unit.Backend.Middleware;

[SupportedOSPlatform("windows")]
public class SecurityHeadersMiddlewareTests
{
    [Theory]
    [InlineData("X-Content-Type-Options", "nosniff")]
    [InlineData("X-Frame-Options", "DENY")]
    [InlineData("X-XSS-Protection", "0")]
    [InlineData("Referrer-Policy", "strict-origin-when-cross-origin")]
    [InlineData("Permissions-Policy", "geolocation=(), microphone=(), camera=(), payment=(), usb=(), accelerometer=(), gyroscope=()")]
    public async Task InvokeAsync_AnyRequest_AddsTheHeader(string header, string expectedValue)
    {
        DefaultHttpContext context = new();

        await new SecurityHeadersMiddleware(_ => Task.CompletedTask).InvokeAsync(context);

        Assert.Equal(expectedValue, context.Response.Headers[header].ToString());
    }

    // The backend serves only JSON and files; a CSP belongs on what serves the frontend's HTML (frontend-web.config)
    [Fact]
    public async Task InvokeAsync_AnyRequest_SetsNoContentSecurityPolicy()
    {
        DefaultHttpContext context = new();

        await new SecurityHeadersMiddleware(_ => Task.CompletedTask).InvokeAsync(context);

        Assert.False(context.Response.Headers.ContainsKey("Content-Security-Policy"));
    }

    [Fact]
    public async Task InvokeAsync_AnyRequest_CallsTheRestOfThePipelineOnce()
    {
        int calls = 0;

        await new SecurityHeadersMiddleware(_ =>
        {
            calls++;
            return Task.CompletedTask;
        }).InvokeAsync(new DefaultHttpContext());

        Assert.Equal(1, calls);
    }
}
