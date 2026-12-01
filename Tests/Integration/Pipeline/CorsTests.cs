using System.Net;
using Tests.Common.Tools;

namespace Tests.Integration.Pipeline;

// Only the FrontendDomains origins may call the backend from a browser, with the login cookie (credentials)
[Collection(MapsterGlobalSettingsCollection.Name)]
public class CorsTests
{
    [Fact]
    public async Task Request_FromTheFrontend_GetsTheCorsHeadersWithCredentials()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = backend.CreateClient();
        using HttpRequestMessage request = GetFrom(TestBackend.FrontendOrigin);

        using HttpResponseMessage response = await client.SendAsync(request, TestContext.Current.CancellationToken);

        Assert.Equal(TestBackend.FrontendOrigin, Assert.Single(response.Headers.GetValues("Access-Control-Allow-Origin")));
        Assert.Equal("true", Assert.Single(response.Headers.GetValues("Access-Control-Allow-Credentials")));
    }

    [Fact]
    public async Task Request_FromAnotherOrigin_GetsNoCorsHeaders()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = backend.CreateClient();
        using HttpRequestMessage request = GetFrom("https://elsewhere.test");

        using HttpResponseMessage response = await client.SendAsync(request, TestContext.Current.CancellationToken);

        Assert.False(response.Headers.Contains("Access-Control-Allow-Origin"));
    }

    [Fact]
    public async Task Preflight_FromTheFrontend_AllowsTheMethodAndIsCachedForTenMinutes()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = backend.CreateClient();
        using HttpRequestMessage preflight = new(HttpMethod.Options, "/api/Account/Login");
        preflight.Headers.Add("Origin", TestBackend.FrontendOrigin);
        preflight.Headers.Add("Access-Control-Request-Method", "POST");
        preflight.Headers.Add("Access-Control-Request-Headers", "content-type");

        using HttpResponseMessage response = await client.SendAsync(preflight, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(TestBackend.FrontendOrigin, Assert.Single(response.Headers.GetValues("Access-Control-Allow-Origin")));
        Assert.Contains("POST", Assert.Single(response.Headers.GetValues("Access-Control-Allow-Methods")));
        Assert.Equal("600", Assert.Single(response.Headers.GetValues("Access-Control-Max-Age")));
    }

    // ASP.NET Core answers a preflight from an allowed origin with the methods and headers the policy allows, whatever
    // it asked for, and the browser refuses the request when its method or a header isn't among them
    [Fact]
    public async Task Preflight_ForAMethodAndHeaderTheApiDoesntUse_ListsOnlyTheOnesItUses()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = backend.CreateClient();
        using HttpRequestMessage preflight = new(HttpMethod.Options, "/api/Account/Login");
        preflight.Headers.Add("Origin", TestBackend.FrontendOrigin);
        preflight.Headers.Add("Access-Control-Request-Method", "DELETE");
        preflight.Headers.Add("Access-Control-Request-Headers", "authorization, x-custom");

        using HttpResponseMessage response = await client.SendAsync(preflight, TestContext.Current.CancellationToken);

        Assert.Equal(["GET", "POST", "PUT"], ListedIn(response, "Access-Control-Allow-Methods"));
        Assert.Equal(["Content-Type"], ListedIn(response, "Access-Control-Allow-Headers"));
    }

    // A header's comma-separated values, however the server split them into lines
    private static List<string> ListedIn(HttpResponseMessage response, string header)
    {
        return response.Headers.GetValues(header)
            .SelectMany(value => value.Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries))
            .ToList();
    }

    private static HttpRequestMessage GetFrom(string origin)
    {
        HttpRequestMessage request = new(HttpMethod.Get, "/");
        request.Headers.Add("Origin", origin);
        return request;
    }
}
