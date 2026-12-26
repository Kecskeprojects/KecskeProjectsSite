using DatabaseORM.Constants;
using Microsoft.Extensions.Logging;
using System.Net;
using Tests.Common.Tools;

namespace Tests.Integration.Pipeline;

[Collection(MapsterGlobalSettingsCollection.Name)]
public class ResponseTests
{
    // .NET logs each request as Information, and Warning is the level without a setting
    [Theory]
    [InlineData(null, false)]
    [InlineData("Warning", false)]
    [InlineData("Information", true)]
    public async Task AnyRequest_IsLoggedFromTheLevelInTheSettingsUp(string? level, bool isLogged)
    {
        await using TestBackend backend = await TestBackend.StartAsync(
            settings: new Dictionary<string, string?> { ["Logging:FileLogger:LogLevel:Default"] = level });
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.GetAsync("/", TestContext.Current.CancellationToken);

        Assert.Equal(isLogged, backend.TakeLogEntries().Exists(entry => entry.Level == LogLevel.Information));
    }

    // The headers come first in the pipeline, so even a rejected or unknown request gets them
    [Theory]
    [InlineData("/")]
    [InlineData("/api/Nothing/Here")]
    [InlineData("/api/FileDirectory/GetCategories")]
    public async Task AnyRequest_GetsTheSecurityHeaders(string path)
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.GetAsync(path, TestContext.Current.CancellationToken);

        Assert.Equal("nosniff", Assert.Single(response.Headers.GetValues("X-Content-Type-Options")));
        Assert.Equal("DENY", Assert.Single(response.Headers.GetValues("X-Frame-Options")));
        Assert.Equal("0", Assert.Single(response.Headers.GetValues("X-XSS-Protection")));
        Assert.Equal("strict-origin-when-cross-origin", Assert.Single(response.Headers.GetValues("Referrer-Policy")));
        Assert.Equal(
            "geolocation=(), microphone=(), camera=(), payment=(), usb=(), accelerometer=(), gyroscope=()",
            Assert.Single(response.Headers.GetValues("Permissions-Policy")));
    }

    // As an application of the site, the backend gets the path from IIS without its /api; without IIS it comes with it
    [Theory]
    [InlineData("/Account/GetLoggedInAccount")]
    [InlineData("/api/Account/GetLoggedInAccount")]
    public async Task Request_WithOrWithoutApiInThePath_ReachesTheSameAction(string path)
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("anna", "correct horse");
        using HttpClient client = await backend.CreateLoggedInClientAsync("anna", "correct horse");

        using HttpResponseMessage response = await client.GetAsync(path, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("anna", (await JsonResponses.ContentOfAsync(response)).GetProperty("userName").GetString());
    }

    // IIS leaves this to the backend, and gives it the port of the site's HTTPS binding
    [Fact]
    public async Task Request_OverHttp_IsOnlyRedirectedToHttps()
    {
        await using TestBackend backend = await TestBackend.StartAsync(settings: new Dictionary<string, string?> { ["ANCM_HTTPS_PORT"] = "443" });
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.GetAsync(
            "http://localhost/api/Account/GetLoggedInAccount?a=b",
            TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.TemporaryRedirect, response.StatusCode);
        Assert.Equal("https://localhost/api/Account/GetLoggedInAccount?a=b", response.Headers.Location?.OriginalString);
        Assert.Empty(await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }

    // IIS's preload asks for the application's root, which starts the backend
    [Theory]
    [InlineData("/")]
    [InlineData("/api/")]
    public async Task Root_InProduction_SaysTheBackendIsRunning(string path)
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = backend.CreateClient();

        Assert.Equal("The backend is running, now shoo!", await client.GetStringAsync(path, TestContext.Current.CancellationToken));
    }

    [Fact]
    public async Task OpenApiDocument_InProduction_IsNotServed()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.GetAsync("/openapi/v1.json", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task OpenApiDocument_InDevelopment_IsServed()
    {
        await using TestBackend backend = await TestBackend.StartAsync(EnvironmentConstants.Development);
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.GetAsync("/openapi/v1.json", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("\"openapi\"", await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }

    // A ServiceException from the service layer reaches the client through ErrorLoggingFilter
    [Fact]
    public async Task Register_TakenName_Answers409WithTheServicesMessage()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("kecske", "correct horse");
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.PostAsync(
            "/api/Account/Register",
            TestBackend.LoginForm("kecske", "another password"),
            TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("Username already exists.", await JsonResponses.ErrorOfAsync(response));
    }

    // [ApiController] rejects a form that fails its validation attributes before the action runs. The frontend shows the
    // "error" of a GenericResponse, so the messages must be there, not in a ProblemDetails
    [Fact]
    public async Task Register_PasswordTooShort_Answers400WithTheValidationMessageAsTheError()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.PostAsync(
            "/api/Account/Register",
            TestBackend.LoginForm("kecske", "short"),
            TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/json", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal("Password has to be between 6-100 characters!", await JsonResponses.ErrorOfAsync(response));
        Assert.Empty(backend.Accounts);
    }

    [Fact]
    public async Task Register_TwoInvalidFields_GivesBothMessages()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.PostAsync(
            "/api/Account/Register",
            TestBackend.LoginForm("", "short"),
            TestContext.Current.CancellationToken);

        string? error = await JsonResponses.ErrorOfAsync(response);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("UserName", error);
        Assert.Contains("Password has to be between 6-100 characters!", error);
    }
}
