using DatabaseORM.Enums;
using Backend.Constants;
using DatabaseORM.Model;
using Microsoft.Extensions.Time.Testing;
using System.Globalization;
using System.Net;
using System.Text.Json;
using Tests.Common.Tools;

namespace Tests.Integration.Pipeline;

// The account actions besides the login: registration, the logged-in account, logout, the secret key that resets a
// password, and an admin's changes of another account
[Collection(MapsterGlobalSettingsCollection.Name)]
public class AccountTests
{
    private const string Password = "correct horse";
    private const string NewPassword = "new password";

    // A new account can't log in until it is approved, and the secret key it gets back is the only way to reset its password
    [Fact]
    public async Task Register_NewName_ReturnsTheSecretKeyAndWaitsForApproval()
    {
        await using TestBackend backend = await TestBackend.StartAsync(remoteIpAddress: IPAddress.Parse("203.0.113.7"));
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.PostAsync("/api/Account/Register", TestBackend.LoginForm("kecske", Password), TestContext.Current.CancellationToken);
        using HttpResponseMessage login = await TestBackend.LoginAsync(client, "kecske", Password);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        string? secretKey = (await JsonResponses.ContentOf(response)).GetString();
        Assert.True(Guid.TryParse(secretKey, out _));
        Account account = Assert.Single(backend.Accounts);
        Assert.Equal("kecske", account.UserName);
        Assert.Equal((byte) RegistrationStatusEnum.Waiting, account.RegistrationStatus);
        Assert.Equal("203.0.113.7", account.RegistrationIpAddress);
        Assert.Equal(HttpStatusCode.Unauthorized, login.StatusCode);

        using HttpResponseMessage reset = await client.PutAsync("/api/Account/ResetPassword", ResetForm("kecske", secretKey!, NewPassword), TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
    }

    [Fact]
    public async Task GetLoggedInAccount_LoggedIn_ReturnsTheAccount()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("kecske", Password, "Admin");
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.GetAsync("/api/Account/GetLoggedInAccount", TestContext.Current.CancellationToken);

        JsonElement account = await JsonResponses.ContentOf(response);
        Assert.Equal(1, account.GetProperty("accountId").GetInt32());
        Assert.Equal("kecske", account.GetProperty("userName").GetString());
        Assert.Equal("Admin", Assert.Single(account.GetProperty("roles").EnumerateArray()).GetString());
        Assert.False(response.Headers.Contains("Set-Cookie"));
    }

    // The cookie has the roles of the login, but the account's present ones count
    [Fact]
    public async Task Request_RolesChangedSinceTheLogin_CountsWithTheNewOnes()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("anna", Password);
        using HttpClient client = await backend.CreateLoggedInClientAsync("anna", Password);

        backend.Accounts[0].Roles.Add(new Role { Name = "Admin" });
        using HttpResponseMessage withTheRole = await client.GetAsync("/api/Account/GetUsers", TestContext.Current.CancellationToken);
        backend.Accounts[0].Roles.Clear();
        using HttpResponseMessage withoutTheRole = await client.GetAsync("/api/Account/GetUsers", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, withTheRole.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, withoutTheRole.StatusCode);
    }

    // The browser that changes the password stays logged in, for as long as it would have been
    [Fact]
    public async Task ChangePasswordAndResetPassword_LoggedInElsewhere_EndTheOtherLogins()
    {
        FakeTimeProvider clock = new(new DateTimeOffset(2026, 12, 24, 8, 0, 0, TimeSpan.Zero));
        await using TestBackend backend = await TestBackend.StartAsync(timeProvider: clock);
        string secretKey = await backend.AddAccountAsync("anna", Password);
        using HttpClient client = backend.CreateClient();
        using HttpClient other = await backend.CreateLoggedInClientAsync("anna", Password);
        using HttpResponseMessage login = await TestBackend.LoginAsync(client, "anna", Password, rememberMe: true);
        client.DefaultRequestHeaders.Add("Cookie", CookieOf(login).Split(';')[0]);
        clock.Advance(TimeSpan.FromHours(1));

        using HttpResponseMessage change = await client.PutAsync("/api/Account/ChangePassword", OwnForm(Password), TestContext.Current.CancellationToken);
        _ = client.DefaultRequestHeaders.Remove("Cookie");
        client.DefaultRequestHeaders.Add("Cookie", CookieOf(change).Split(';')[0]);
        HttpStatusCode own = await StatusOfARequestAsync(client);
        HttpStatusCode elsewhere = await StatusOfARequestAsync(other);
        using HttpResponseMessage reset = await other.PutAsync("/api/Account/ResetPassword", ResetForm("anna", secretKey, Password), TestContext.Current.CancellationToken);
        HttpStatusCode ownAfterTheReset = await StatusOfARequestAsync(client);
        using HttpResponseMessage newLogin = await TestBackend.LoginAsync(client, "anna", Password);

        Assert.Contains("expires=Tue, 29 Dec 2026 08:00:00 GMT", CookieOf(change), StringComparison.OrdinalIgnoreCase);
        Assert.Equal(HttpStatusCode.OK, own);
        Assert.Equal(HttpStatusCode.Unauthorized, elsewhere);
        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, ownAfterTheReset);

        // The ended cookie is deleted first, so the new one is what the browser keeps
        Assert.DoesNotContain("expires=Thu, 01 Jan 1970", newLogin.Headers.GetValues("Set-Cookie").Last(), StringComparison.OrdinalIgnoreCase);

        static async Task<HttpStatusCode> StatusOfARequestAsync(HttpClient client)
        {
            using HttpResponseMessage response = await client.GetAsync("/api/File/GetCategories", TestContext.Current.CancellationToken);
            return response.StatusCode;
        }
    }

    [Fact]
    public async Task Request_RejectedSinceTheLogin_Answers401AndDeletesTheCookie()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("anna", Password);
        using HttpClient client = await backend.CreateLoggedInClientAsync("anna", Password);
        backend.Accounts[0].RegistrationStatus = (byte) RegistrationStatusEnum.Rejected;

        using HttpResponseMessage response = await client.GetAsync("/api/Account/GetLoggedInAccount", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.StartsWith($"{AuthenticationConstants.CookieName}=;", CookieOf(response));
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
        using HttpResponseMessage newLogin = await TestBackend.LoginAsync(client, "kecske", NewPassword);
        using HttpResponseMessage oldLogin = await TestBackend.LoginAsync(client, "kecske", Password);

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

    // Their own key takes the password, on the profile page
    [Fact]
    public async Task GenerateNewSecretKey_OwnAccount_Answers400AndKeepsTheKey()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        string key = await backend.AddAccountAsync("kecske", Password, "Admin");
        using HttpClient admin = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await admin.PutAsync("/api/Account/GenerateNewSecretKey/1", null, TestContext.Current.CancellationToken);
        using HttpResponseMessage reset = await admin.PutAsync("/api/Account/ResetPassword", ResetForm("kecske", key, NewPassword), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
    }

    [Fact]
    public async Task ChangePasswordAndGenerateOwnSecretKey_RightPassword_ChangeTheLoggedInAccount()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("kecske", Password, "Admin");
        _ = await backend.AddAccountAsync("anna", Password);
        using HttpClient client = await backend.CreateLoggedInClientAsync("anna", Password);

        using HttpResponseMessage change = await client.PutAsync("/api/Account/ChangePassword", OwnForm(Password), TestContext.Current.CancellationToken);
        _ = client.DefaultRequestHeaders.Remove("Cookie");
        client.DefaultRequestHeaders.Add("Cookie", CookieOf(change).Split(';')[0]);
        using HttpResponseMessage newKey = await client.PutAsync("/api/Account/GenerateOwnSecretKey", OwnForm(NewPassword), TestContext.Current.CancellationToken);
        using HttpResponseMessage login = await TestBackend.LoginAsync(client, "anna", NewPassword);
        using HttpResponseMessage otherLogin = await TestBackend.LoginAsync(client, "kecske", Password);

        Assert.Equal("Your password has been changed!", await JsonResponses.MessageOf(change));
        Assert.True(Guid.TryParse((await JsonResponses.ContentOf(newKey)).GetString(), out _));
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        Assert.Equal(HttpStatusCode.OK, otherLogin.StatusCode);
    }

    // Not a 401, which would send the page to the login. The login itself was the first request that counts
    [Theory]
    [InlineData("/api/Account/ChangePassword")]
    [InlineData("/api/Account/GenerateOwnSecretKey")]
    public async Task ChangeOfTheOwnAccount_WrongPasswords_Answer400UntilTheRateLimit(string address)
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("anna", Password);
        using HttpClient client = await backend.CreateLoggedInClientAsync("anna", Password);

        for (int attempt = 1; attempt < RateLimitPolicies.AuthenticationPermitLimit; attempt++)
        {
            using HttpResponseMessage wrong = await client.PutAsync(address, OwnForm("wrong password"), TestContext.Current.CancellationToken);
            Assert.Equal(HttpStatusCode.BadRequest, wrong.StatusCode);
            Assert.Equal("Your current password is incorrect.", await JsonResponses.ErrorOf(wrong));
        }

        using HttpResponseMessage right = await client.PutAsync(address, OwnForm(Password), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.TooManyRequests, right.StatusCode);
    }

    // The roles to choose from come by name; the saved account can log in with the ones it got
    [Fact]
    public async Task UpdateAccount_Admin_ApprovesAnotherAccountWithItsRoles()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        backend.Roles.AddRange([new Role { Name = "Friends" }, new Role { Name = "Admin" }, new Role { Name = "Family" }]);
        _ = await backend.AddAccountAsync("kecske", Password, "Admin");
        _ = await backend.AddAccountAsync("anna", Password);
        backend.Accounts[1].RegistrationStatus = (byte) RegistrationStatusEnum.Waiting;
        using HttpClient admin = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage roles = await admin.GetAsync("/api/Role/GetRoles", TestContext.Current.CancellationToken);
        using HttpResponseMessage response = await admin.PutAsync(
            "/api/Account/UpdateAccount/2", UpdateForm(RegistrationStatusEnum.Approved, "Family", "Friends"), TestContext.Current.CancellationToken);
        using HttpResponseMessage login = await TestBackend.LoginAsync(admin, "anna", Password);

        string?[] allRoles = ["Admin", "Family", "Friends"];
        Assert.Equal(allRoles, (await JsonResponses.ContentOf(roles)).EnumerateArray().Select(role => role.GetString()));
        Assert.Equal("The account has been saved.", await JsonResponses.MessageOf(response));
        string?[] chosenRoles = ["Family", "Friends"];
        JsonElement account = await JsonResponses.ContentOf(login);
        Assert.Equal(chosenRoles, account.GetProperty("roles").EnumerateArray().Select(role => role.GetString()).Order(StringComparer.Ordinal));
    }

    // Whoever takes their own Admin role or approval couldn't give it back
    [Fact]
    public async Task UpdateAccount_OwnAccount_Answers400AndChangesNothing()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("kecske", Password, "Admin");
        using HttpClient admin = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await admin.PutAsync(
            "/api/Account/UpdateAccount/1", UpdateForm(RegistrationStatusEnum.Rejected), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("You can't change your own account here.", await JsonResponses.ErrorOf(response));
        Account account = Assert.Single(backend.Accounts);
        Assert.Equal((byte) RegistrationStatusEnum.Approved, account.RegistrationStatus);
        Assert.Equal("Admin", Assert.Single(account.Roles).Name);
    }

    [Theory]
    [InlineData("GET", "/api/Role/GetRoles")]
    [InlineData("PUT", "/api/Account/UpdateAccount/1")]
    public async Task AccountAdministration_NotAdmin_Answers403(string method, string address)
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("kecske", Password, "Admin");
        _ = await backend.AddAccountAsync("anna", Password);
        using HttpClient client = await backend.CreateLoggedInClientAsync("anna", Password);
        using HttpRequestMessage request = new(new HttpMethod(method), address);

        using HttpResponseMessage response = await client.SendAsync(request, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    private static string CookieOf(HttpResponseMessage response)
    {
        return Assert.Single(response.Headers.GetValues("Set-Cookie"));
    }

    // As the account's dialog sends it: each switched on role is a field of its own
    private static FormUrlEncodedContent UpdateForm(RegistrationStatusEnum status, params string[] roleNames)
    {
        List<KeyValuePair<string, string>> fields = [new("registrationStatus", ((byte) status).ToString(CultureInfo.InvariantCulture))];
        fields.AddRange(roleNames.Select(roleName => new KeyValuePair<string, string>("roles", roleName)));
        return new FormUrlEncodedContent(fields);
    }

    // Both forms of the profile page in one: each takes its own fields
    private static FormUrlEncodedContent OwnForm(string password)
    {
        return new FormUrlEncodedContent([new("currentPassword", password), new("newPassword", NewPassword), new("password", password)]);
    }

    private static FormUrlEncodedContent ResetForm(string userName, string secretKey, string password)
    {
        return new FormUrlEncodedContent([new("UserName", userName), new("SecretKey", secretKey), new("Password", password)]);
    }
}
