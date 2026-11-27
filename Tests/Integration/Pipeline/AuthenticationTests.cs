using DatabaseORM.Constants;
using System.Net;
using System.Runtime.Versioning;
using System.Text.Json;
using Tests.Common.Tools;

namespace Tests.Integration.Pipeline;

// The cookie login end to end: the cookie's security settings, and the JSON 401 / 403 that the frontend reads (a 401
// sends it to its login page, a 403 only shows the error)
[SupportedOSPlatform("windows")]
[Collection(MapsterGlobalSettingsCollection.Name)]
public class AuthenticationTests
{
    private const string Password = "correct horse";

    [Fact]
    public async Task Request_NotLoggedIn_Answers401WithTheJsonError()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.GetAsync("/api/FileDirectory/GetCategories", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal("You are not logged in!", await JsonResponses.ErrorOf(response));
    }

    [Fact]
    public async Task Login_RightPassword_ReturnsTheAccountAndAnHttpOnlySecureStrictCookie()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("kecske", Password, "Admin");
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.PostAsync(
            "/api/Account/Login",
            TestBackend.LoginForm("kecske", Password),
            TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        JsonElement account = await JsonResponses.ContentOf(response);
        Assert.Equal("kecske", account.GetProperty("userName").GetString());
        Assert.Equal("Admin", Assert.Single(account.GetProperty("roles").EnumerateArray()).GetString());

        string cookie = Assert.Single(response.Headers.GetValues("Set-Cookie"));
        Assert.Contains("httponly", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("secure", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=strict", cookie, StringComparison.OrdinalIgnoreCase);
    }

    // So the site can be tested in Chrome from another origin during development
    [Fact]
    public async Task Login_InDevelopment_SetsACrossSiteCookie()
    {
        await using TestBackend backend = await TestBackend.StartAsync(EnvironmentConstants.Development);
        _ = await backend.AddAccountAsync("kecske", Password);
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.PostAsync(
            "/api/Account/Login",
            TestBackend.LoginForm("kecske", Password),
            TestContext.Current.CancellationToken);

        Assert.Contains("samesite=none", Assert.Single(response.Headers.GetValues("Set-Cookie")), StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Login_WrongPassword_Answers401WithoutACookie()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("kecske", Password);
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.PostAsync(
            "/api/Account/Login",
            TestBackend.LoginForm("kecske", "wrong password"),
            TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal("Username or Password incorrect!", await JsonResponses.ErrorOf(response));
        Assert.False(response.Headers.Contains("Set-Cookie"));
    }

    [Fact]
    public async Task Request_LoggedInWithoutTheRole_Answers403AndKeepsTheLogin()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("anna", Password);
        using HttpClient client = await backend.CreateLoggedInClientAsync("anna", Password);

        using HttpResponseMessage forbidden = await client.GetAsync("/api/Account/GetUsers", TestContext.Current.CancellationToken);
        using HttpResponseMessage stillLoggedIn = await client.GetAsync("/api/Account/GetLoggedInAccount", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Forbidden, forbidden.StatusCode);
        Assert.Equal("You do not have the right roles for this page!", await JsonResponses.ErrorOf(forbidden));
        Assert.Equal(HttpStatusCode.OK, stillLoggedIn.StatusCode);
    }

    [Fact]
    public async Task Request_LoggedInWithTheRole_IsServed()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("kecske", Password, "Admin");
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.GetAsync("/api/Account/GetUsers", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        JsonElement user = Assert.Single((await JsonResponses.ContentOf(response)).EnumerateArray());
        Assert.Equal("kecske", user.GetProperty("userName").GetString());
    }
}
