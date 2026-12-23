using Backend.Communication.Internal;
using Backend.Constants;
using DatabaseORM.Constants;
using Microsoft.Extensions.Time.Testing;
using System.Globalization;
using System.Net;
using System.Text.Json;
using Tests.Common.Tools;

namespace Tests.Integration.Pipeline;

// The cookie login end to end: the cookie's security settings, and the JSON 401 / 403 that the frontend reads (a 401
// sends it to its login page, a 403 only shows the error)
[Collection(MapsterGlobalSettingsCollection.Name)]
public class AuthenticationTests
{
    private const string Password = "correct horse";

    [Fact]
    public async Task Request_NotLoggedIn_Answers401WithTheJsonError()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.GetAsync("/api/File/GetCategories", TestContext.Current.CancellationToken);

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
        Assert.Contains("path=/;", cookie, StringComparison.OrdinalIgnoreCase);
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

    // The live site has two addresses. CookieContainer keeps the cookies as a browser does: by the address and the domain
    [Theory]
    [InlineData("https://www.site.test/", "https://site.test/")]
    [InlineData("https://site.test/", "https://www.site.test/")]
    public async Task Login_WithACookieDomain_CountsAtBothAddressesUntilTheLogoutAtEither(string loginAddress, string otherAddress)
    {
        await using TestBackend backend = await TestBackend.StartAsync(settings: new Dictionary<string, string?> { [ConfigurationKeys.CookieDomainKey] = "site.test" });
        _ = await backend.AddAccountAsync("kecske", Password);
        CookieContainer browser = new();
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage login = await client.PostAsync(
            "/api/Account/Login",
            TestBackend.LoginForm("kecske", Password),
            TestContext.Current.CancellationToken);
        browser.SetCookies(new Uri(loginAddress), Assert.Single(login.Headers.GetValues("Set-Cookie")));

        string cookieAtTheOther = browser.GetCookieHeader(new Uri(otherAddress));
        Assert.Equal(browser.GetCookieHeader(new Uri(loginAddress)), cookieAtTheOther);
        using HttpResponseMessage atTheOther = await GetLoggedInAccountAsync(backend, cookieAtTheOther);
        Assert.Equal(HttpStatusCode.OK, atTheOther.StatusCode);

        client.DefaultRequestHeaders.Add("Cookie", cookieAtTheOther);
        using HttpResponseMessage logout = await client.PostAsync("/api/Account/Logout", null, TestContext.Current.CancellationToken);
        browser.SetCookies(new Uri(otherAddress), Assert.Single(logout.Headers.GetValues("Set-Cookie")));

        Assert.Empty(browser.GetCookieHeader(new Uri(loginAddress)));
        Assert.Empty(browser.GetCookieHeader(new Uri(otherAddress)));
    }

    [Fact]
    public async Task Login_WithoutACookieDomain_SetsACookieForItsOwnAddressOnly()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("kecske", Password);
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.PostAsync(
            "/api/Account/Login",
            TestBackend.LoginForm("kecske", Password),
            TestContext.Current.CancellationToken);

        Assert.DoesNotContain("domain=", Assert.Single(response.Headers.GetValues("Set-Cookie")), StringComparison.OrdinalIgnoreCase);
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
    public async Task Request_LoggedInWithoutTheRole_IsLoggedWithTheAccountAndTheAddress()
    {
        await using TestBackend backend = await TestBackend.StartAsync(remoteIpAddress: IPAddress.Parse("203.0.113.7"));
        _ = await backend.AddAccountAsync("anna", Password);
        using HttpClient client = await backend.CreateLoggedInClientAsync("anna", Password);
        _ = backend.TakeLogEntries();

        using HttpResponseMessage forbidden = await client.GetAsync("/api/Account/GetUsers", TestContext.Current.CancellationToken);

        Log entry = Assert.Single(backend.TakeLogEntries());
        Assert.Contains("Refused a request without the role it needs: GET /Account/GetUsers", entry.Content);
        Assert.Contains("From: 'anna' (account 1) at 203.0.113.7", entry.Content);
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

    // Without "Remember me" there is no expires attribute: the browser deletes the cookie when it closes. The login inside
    // it expires on the server
    [Fact]
    public async Task Login_WithoutRememberMe_SetsACookieThatEndsWithTheBrowserSession()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("kecske", Password);
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.PostAsync(
            "/api/Account/Login",
            TestBackend.LoginForm("kecske", Password),
            TestContext.Current.CancellationToken);

        string cookie = Assert.Single(response.Headers.GetValues("Set-Cookie"));
        Assert.DoesNotContain("expires=", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("max-age=", cookie, StringComparison.OrdinalIgnoreCase);
    }

    // "Remember me" gives the cookie an expiry date at the end of the login's lifetime, so it survives closing the browser
    [Fact]
    public async Task Login_WithRememberMe_SetsACookieThatExpiresWithTheLogin()
    {
        FakeTimeProvider clock = new(new DateTimeOffset(2026, 11, 27, 8, 0, 0, TimeSpan.Zero));
        await using TestBackend backend = await TestBackend.StartAsync(timeProvider: clock);
        _ = await backend.AddAccountAsync("kecske", Password);
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.PostAsync(
            "/api/Account/Login",
            TestBackend.LoginForm("kecske", Password, rememberMe: true),
            TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(clock.GetUtcNow() + AuthenticationConstants.LoginLifetime, ExpiryOf(Assert.Single(response.Headers.GetValues("Set-Cookie"))));
    }

    // A renewal keeps the choice: the remembered cookie's expiry date moves forward with it
    [Fact]
    public async Task Cookie_RememberedAndRenewed_GetsAnExpiryDateFromTheRenewal()
    {
        FakeTimeProvider clock = new(new DateTimeOffset(2026, 11, 27, 8, 0, 0, TimeSpan.Zero));
        await using TestBackend backend = await TestBackend.StartAsync(timeProvider: clock);
        _ = await backend.AddAccountAsync("kecske", Password);
        using HttpClient client = backend.CreateClient();
        using HttpResponseMessage login = await client.PostAsync(
            "/api/Account/Login",
            TestBackend.LoginForm("kecske", Password, rememberMe: true),
            TestContext.Current.CancellationToken);
        string loginCookie = Assert.Single(login.Headers.GetValues("Set-Cookie")).Split(';')[0];

        clock.Advance((AuthenticationConstants.LoginLifetime / 2) + TimeSpan.FromHours(1));
        using HttpResponseMessage renewal = await GetLoggedInAccountAsync(backend, loginCookie);

        Assert.Equal(clock.GetUtcNow() + AuthenticationConstants.LoginLifetime, ExpiryOf(Assert.Single(renewal.Headers.GetValues("Set-Cookie"))));
    }

    // The login lasts AuthenticationConstants.LoginLifetime and slides: a request in the second half of it gets a new cookie
    // for the whole lifetime again. Requests in the first half don't renew it, so an idle login ends between half of the
    // lifetime and all of it after the last request
    [Fact]
    public async Task Cookie_UsedInTheSecondHalfOfItsLifetime_IsRenewedForTheWholeLifetime()
    {
        TimeSpan halfLifetime = AuthenticationConstants.LoginLifetime / 2;
        FakeTimeProvider clock = new(new DateTimeOffset(2026, 11, 27, 8, 0, 0, TimeSpan.Zero));
        await using TestBackend backend = await TestBackend.StartAsync(timeProvider: clock);
        _ = await backend.AddAccountAsync("kecske", Password);
        string loginCookie = await LoginCookieAsync(backend);

        clock.Advance(halfLifetime - TimeSpan.FromHours(1));
        using HttpResponseMessage firstHalf = await GetLoggedInAccountAsync(backend, loginCookie);
        clock.Advance(TimeSpan.FromHours(2));
        using HttpResponseMessage secondHalf = await GetLoggedInAccountAsync(backend, loginCookie);
        string renewedCookie = Assert.Single(secondHalf.Headers.GetValues("Set-Cookie")).Split(';')[0];
        clock.Advance(halfLifetime);
        using HttpResponseMessage originalAfterItsLifetime = await GetLoggedInAccountAsync(backend, loginCookie);
        using HttpResponseMessage renewedAtTheSameTime = await GetLoggedInAccountAsync(backend, renewedCookie);

        Assert.Equal(HttpStatusCode.OK, firstHalf.StatusCode);
        Assert.False(firstHalf.Headers.Contains("Set-Cookie"));
        Assert.Equal(HttpStatusCode.OK, secondHalf.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, originalAfterItsLifetime.StatusCode);
        Assert.Equal(HttpStatusCode.OK, renewedAtTheSameTime.StatusCode);
    }

    [Fact]
    public async Task Cookie_UnusedForAlmostItsWholeLifetime_StillLogsIn()
    {
        FakeTimeProvider clock = new(new DateTimeOffset(2026, 11, 27, 8, 0, 0, TimeSpan.Zero));
        await using TestBackend backend = await TestBackend.StartAsync(timeProvider: clock);
        _ = await backend.AddAccountAsync("kecske", Password);
        string loginCookie = await LoginCookieAsync(backend);

        clock.Advance(AuthenticationConstants.LoginLifetime - TimeSpan.FromMinutes(1));
        using HttpResponseMessage response = await GetLoggedInAccountAsync(backend, loginCookie);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Cookie_UnusedForItsWholeLifetime_NoLongerLogsIn()
    {
        FakeTimeProvider clock = new(new DateTimeOffset(2026, 11, 27, 8, 0, 0, TimeSpan.Zero));
        await using TestBackend backend = await TestBackend.StartAsync(timeProvider: clock);
        _ = await backend.AddAccountAsync("kecske", Password);
        string loginCookie = await LoginCookieAsync(backend);

        clock.Advance(AuthenticationConstants.LoginLifetime + TimeSpan.FromMinutes(1));
        using HttpResponseMessage response = await GetLoggedInAccountAsync(backend, loginCookie);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    private static async Task<string> LoginCookieAsync(TestBackend backend)
    {
        using HttpClient client = backend.CreateClient();
        using HttpResponseMessage response = await client.PostAsync(
            "/api/Account/Login",
            TestBackend.LoginForm("kecske", Password),
            TestContext.Current.CancellationToken);
        return Assert.Single(response.Headers.GetValues("Set-Cookie")).Split(';')[0];
    }

    private static async Task<HttpResponseMessage> GetLoggedInAccountAsync(TestBackend backend, string cookie)
    {
        using HttpClient client = backend.CreateClient();
        client.DefaultRequestHeaders.Add("Cookie", cookie);
        return await client.GetAsync("/api/Account/GetLoggedInAccount", TestContext.Current.CancellationToken);
    }

    // The "expires=..." attribute of a Set-Cookie header ("expires=Wed, 02 Dec 2026 08:00:00 GMT")
    private static DateTimeOffset ExpiryOf(string setCookie)
    {
        string expires = setCookie.Split(';')
            .Select(attribute => attribute.Trim())
            .Single(attribute => attribute.StartsWith("expires=", StringComparison.OrdinalIgnoreCase))["expires=".Length..];
        return DateTimeOffset.Parse(expires, CultureInfo.InvariantCulture);
    }
}
