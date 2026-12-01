using Backend.Communication.Internal;
using Backend.Constants;
using Microsoft.Extensions.Logging;
using System.Net;
using Tests.Common.Tools;

namespace Tests.Integration.Pipeline;

// AccountController allows RateLimitPolicies.AuthenticationPermitLimit requests a minute per address. The limiter runs
// after CORS, so a rejection still carries the CORS headers and the frontend can read it
[Collection(MapsterGlobalSettingsCollection.Name)]
public class RateLimitingTests
{
    [Fact]
    public async Task AccountRequest_OverTheLimit_Answers429WithRetryAfterAndTheCorsHeaders()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = backend.CreateClient();

        for (int attempt = 0; attempt < RateLimitPolicies.AuthenticationPermitLimit; attempt++)
        {
            using HttpRequestMessage login = LoginFromTheFrontend();
            using HttpResponseMessage allowed = await client.SendAsync(login, TestContext.Current.CancellationToken);
            Assert.NotEqual(HttpStatusCode.TooManyRequests, allowed.StatusCode);
        }

        using HttpRequestMessage lastLogin = LoginFromTheFrontend();
        using HttpResponseMessage rejected = await client.SendAsync(lastLogin, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.TooManyRequests, rejected.StatusCode);
        Assert.True(rejected.Headers.RetryAfter?.Delta > TimeSpan.Zero);
        Assert.Equal(TestBackend.FrontendOrigin, Assert.Single(rejected.Headers.GetValues("Access-Control-Allow-Origin")));
        Assert.StartsWith("Too many attempts.", await JsonResponses.ErrorOf(rejected));
    }

    [Fact]
    public async Task AccountRequest_OverTheLimit_LogsAWarningWithTheAddress()
    {
        await using TestBackend backend = await TestBackend.StartAsync(remoteIpAddress: IPAddress.Parse("203.0.113.7"));
        using HttpClient client = backend.CreateClient();
        for (int attempt = 0; attempt < RateLimitPolicies.AuthenticationPermitLimit; attempt++)
        {
            using HttpRequestMessage login = LoginFromTheFrontend();
            using HttpResponseMessage allowed = await client.SendAsync(login, TestContext.Current.CancellationToken);
        }

        Assert.DoesNotContain(backend.TakeLogEntries(), IsRateLimitEntry);

        using HttpRequestMessage lastLogin = LoginFromTheFrontend();
        using HttpResponseMessage rejected = await client.SendAsync(lastLogin, TestContext.Current.CancellationToken);

        Log entry = Assert.Single(backend.TakeLogEntries(), IsRateLimitEntry);
        Assert.Equal(LogLevel.Warning, entry.Level);
        Assert.Contains("POST /api/Account/Login from 203.0.113.7", entry.Content);
    }

    // GetLoggedInAccount runs on every page load, so it opts out with [DisableRateLimiting]
    [Fact]
    public async Task ActionThatOptsOut_ManyRequests_AreNeverRejected()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = backend.CreateClient();

        for (int attempt = 0; attempt < RateLimitPolicies.AuthenticationPermitLimit * 2; attempt++)
        {
            using HttpResponseMessage response = await client.GetAsync("/api/Account/GetLoggedInAccount", TestContext.Current.CancellationToken);
            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        }
    }

    private static bool IsRateLimitEntry(Log entry)
    {
        return entry.Content.Contains("over the rate limit", StringComparison.Ordinal);
    }

    private static HttpRequestMessage LoginFromTheFrontend()
    {
        HttpRequestMessage request = new(HttpMethod.Post, "/api/Account/Login")
        {
            Content = TestBackend.LoginForm("nobody", "wrong password")
        };
        request.Headers.Add("Origin", TestBackend.FrontendOrigin);
        return request;
    }
}
