using DatabaseORM.Constants;
using System.Net;
using System.Runtime.Versioning;
using Tests.Common.Tools;

namespace Tests.Integration.Pipeline;

[SupportedOSPlatform("windows")]
[Collection(MapsterGlobalSettingsCollection.Name)]
public class ResponseTests
{
    // A wrong login logs an error; with a typo in the minimum level, that log call used to throw and turn the 401 into a 500
    [Fact]
    public async Task RequestThatLogs_TypoInTheLogLevelSetting_IsStillAnswered()
    {
        await using TestBackend backend = await TestBackend.StartAsync(
            settings: new Dictionary<string, string?> { ["Logging:FileLogger:MinLogLevel"] = "Warnig" });
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.PostAsync(
            "/api/Account/Login",
            TestBackend.LoginForm("nobody", "wrong password"),
            TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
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
    }

    [Fact]
    public async Task Root_InProduction_SaysTheBackendIsRunning()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = backend.CreateClient();

        Assert.Equal("The backend is running, now shoo!", await client.GetStringAsync("/", TestContext.Current.CancellationToken));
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
        Assert.Equal("Username already exists.", await JsonResponses.ErrorOf(response));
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
        Assert.Equal("Password has to be between 6-100 characters!", await JsonResponses.ErrorOf(response));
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

        string? error = await JsonResponses.ErrorOf(response);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("UserName", error);
        Assert.Contains("Password has to be between 6-100 characters!", error);
    }
}
