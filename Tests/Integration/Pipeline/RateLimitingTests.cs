using Backend.Constants;
using System.Net;
using Tests.Common.Tools;

namespace Tests.Integration.Pipeline;

// AccountController allows RateLimitPolicies.AuthenticationPermitLimit requests a minute per address
[Collection(MapsterGlobalSettingsCollection.Name)]
public class RateLimitingTests
{
    [Fact]
    public async Task AccountRequest_OverTheLimit_Answers429WithRetryAfter()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = backend.CreateClient();

        for (int attempt = 0; attempt < RateLimitPolicies.AuthenticationPermitLimit; attempt++)
        {
            using HttpResponseMessage allowed = await TestBackend.LoginAsync(client, "nobody", "wrong password");
            Assert.NotEqual(HttpStatusCode.TooManyRequests, allowed.StatusCode);
        }

        using HttpResponseMessage rejected = await TestBackend.LoginAsync(client, "nobody", "wrong password");

        Assert.Equal(HttpStatusCode.TooManyRequests, rejected.StatusCode);
        Assert.True(rejected.Headers.RetryAfter?.Delta > TimeSpan.Zero);
        Assert.StartsWith("Too many attempts.", await JsonResponses.ErrorOfAsync(rejected));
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
}
