using Backend.Constants;
using System.Net;
using Tests.Common.Tools;

namespace Tests.Integration.Pipeline;

// CrossSiteRequestMiddleware refuses what another site starts in a visitor's browser, which tells it in the Sec-Fetch-Site header
[Collection(MapsterGlobalSettingsCollection.Name)]
public class CrossSiteRequestTests
{
    // A link on another site may lead here, so only changes are refused
    [Theory]
    [InlineData("POST", "/api/Account/Logout", "cross-site", HttpStatusCode.Forbidden)]
    [InlineData("POST", "/api/Account/Logout", "same-origin", HttpStatusCode.OK)]
    [InlineData("GET", "/api/Account/GetLoggedInAccount", "cross-site", HttpStatusCode.Unauthorized)]
    public async Task Request_StartedByASite_IsRefusedOnlyForAChangeFromAnotherOne(string method, string address, string site, HttpStatusCode expected)
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = backend.CreateClient();
        client.DefaultRequestHeaders.Add("Sec-Fetch-Site", site);
        using HttpRequestMessage request = new(new HttpMethod(method), address);

        using HttpResponseMessage response = await client.SendAsync(request, TestContext.Current.CancellationToken);

        Assert.Equal(expected, response.StatusCode);
    }

    // Otherwise a page elsewhere could keep its visitors from logging in here
    [Fact]
    public async Task Login_StartedByAnotherSite_DoesntCountForTheRateLimit()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("kecske");
        using HttpClient otherSite = backend.CreateClient();
        otherSite.DefaultRequestHeaders.Add("Sec-Fetch-Site", "cross-site");
        using HttpClient client = backend.CreateClient();

        for (int attempt = 0; attempt < RateLimitPolicies.AuthenticationPermitLimit; attempt++)
        {
            using HttpResponseMessage refused = await TestBackend.LoginAsync(otherSite, "kecske");
            Assert.Equal("This request came from another site.", await JsonResponses.ErrorOfAsync(refused));
        }

        using HttpResponseMessage login = await TestBackend.LoginAsync(client, "kecske");

        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
    }
}
