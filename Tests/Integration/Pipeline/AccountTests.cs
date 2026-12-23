using DatabaseORM.Enums;
using Backend.Constants;
using DatabaseORM.Model;
using System.Net;
using System.Text.Json;
using Tests.Common.Tools;

namespace Tests.Integration.Pipeline;

// The account actions besides the login: registration, the logged-in account, logout, and the secret key that resets a
// password
[Collection(MapsterGlobalSettingsCollection.Name)]
public class AccountTests
{
    private const string Password = "correct horse";
    private const string NewPassword = "new password";

    // A new account can't log in until it is approved, and the secret key it gets back is the only way to reset its password
    [Fact]
    public async Task Register_NewName_ReturnsTheSecretKeyAndWaitsForApproval()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.PostAsync("/api/Account/Register", TestBackend.LoginForm("kecske", Password), TestContext.Current.CancellationToken);
        using HttpResponseMessage login = await client.PostAsync("/api/Account/Login", TestBackend.LoginForm("kecske", Password), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        string? secretKey = (await JsonResponses.ContentOf(response)).GetString();
        Assert.True(Guid.TryParse(secretKey, out _));
        Account account = Assert.Single(backend.Accounts);
        Assert.Equal("kecske", account.UserName);
        Assert.Equal((byte) RegistrationStatus.Waiting, account.RegistrationStatus);
        Assert.Equal(HttpStatusCode.Unauthorized, login.StatusCode);

        using HttpResponseMessage reset = await client.PutAsync("/api/Account/ResetPassword", ResetForm("kecske", secretKey!, NewPassword), TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
    }

    [Fact]
    public async Task GetLoggedInAccount_LoggedIn_ReturnsTheAccountFromTheCookie()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("kecske", Password, "Admin");
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.GetAsync("/api/Account/GetLoggedInAccount", TestContext.Current.CancellationToken);

        JsonElement account = await JsonResponses.ContentOf(response);
        Assert.Equal(1, account.GetProperty("accountId").GetInt32());
        Assert.Equal("kecske", account.GetProperty("userName").GetString());
        Assert.Equal("Admin", Assert.Single(account.GetProperty("roles").EnumerateArray()).GetString());
    }

    [Fact]
    public async Task Logout_LoggedIn_TellsTheBrowserToDeleteTheCookie()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("kecske", Password);
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.PostAsync("/api/Account/Logout", null, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("You have been logged out!", await JsonResponses.MessageOf(response));
        string cookie = Assert.Single(response.Headers.GetValues("Set-Cookie"));
        Assert.StartsWith($"{AuthenticationConstants.CookieName}=;", cookie);
        Assert.Contains("expires=Thu, 01 Jan 1970", cookie, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task ResetPassword_RightSecretKey_ReplacesThePassword()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        string secretKey = await backend.AddAccountAsync("kecske", Password);
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.PutAsync("/api/Account/ResetPassword", ResetForm("kecske", secretKey, NewPassword), TestContext.Current.CancellationToken);
        using HttpResponseMessage newLogin = await client.PostAsync("/api/Account/Login", TestBackend.LoginForm("kecske", NewPassword), TestContext.Current.CancellationToken);
        using HttpResponseMessage oldLogin = await client.PostAsync("/api/Account/Login", TestBackend.LoginForm("kecske", Password), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Your password has been reset!", await JsonResponses.MessageOf(response));
        Assert.Equal(HttpStatusCode.OK, newLogin.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, oldLogin.StatusCode);
    }

    // Not 401: the frontend would treat it as an expired session and go to the login page
    [Fact]
    public async Task ResetPassword_WrongSecretKey_Answers400()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("kecske", Password);
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.PutAsync(
            "/api/Account/ResetPassword",
            ResetForm("kecske", Guid.NewGuid().ToString(), NewPassword),
            TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("Key is incorrect.", await JsonResponses.ErrorOf(response));
    }

    [Fact]
    public async Task ResetPassword_KeyOfTheWrongLength_Answers400WithTheValidationMessage()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("kecske", Password);
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.PutAsync("/api/Account/ResetPassword", ResetForm("kecske", "short", NewPassword), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("The key is not the correct length!", await JsonResponses.ErrorOf(response));
    }

    // An admin gives a user who lost the key a new one
    [Fact]
    public async Task GenerateNewSecretKey_Admin_ReturnsANewKeyThatResetsThePassword()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("kecske", Password, "Admin");
        string oldKey = await backend.AddAccountAsync("anna", Password);
        using HttpClient admin = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await admin.PutAsync("/api/Account/GenerateNewSecretKey/2", null, TestContext.Current.CancellationToken);
        string? newKey = (await JsonResponses.ContentOf(response)).GetString();
        using HttpResponseMessage oldKeyReset = await admin.PutAsync("/api/Account/ResetPassword", ResetForm("anna", oldKey, NewPassword), TestContext.Current.CancellationToken);
        using HttpResponseMessage newKeyReset = await admin.PutAsync("/api/Account/ResetPassword", ResetForm("anna", newKey!, NewPassword), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(Guid.TryParse(newKey, out _));
        Assert.Equal(HttpStatusCode.BadRequest, oldKeyReset.StatusCode);
        Assert.Equal(HttpStatusCode.OK, newKeyReset.StatusCode);
    }

    [Fact]
    public async Task GenerateNewSecretKey_NotAdmin_Answers403()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("anna", Password);
        using HttpClient client = await backend.CreateLoggedInClientAsync("anna", Password);

        using HttpResponseMessage response = await client.PutAsync("/api/Account/GenerateNewSecretKey/1", null, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    private static FormUrlEncodedContent ResetForm(string userName, string secretKey, string password)
    {
        return new FormUrlEncodedContent([new("UserName", userName), new("SecretKey", secretKey), new("Password", password)]);
    }
}
