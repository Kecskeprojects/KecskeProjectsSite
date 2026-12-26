using Backend.Constants;
using Backend.Controllers;
using DatabaseORM.Constants;
using DatabaseORM.Enums;
using DatabaseORM.Model;
using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.AspNetCore.Mvc.Controllers;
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
    private const string NewPassword = "new password";

    // Anybody can send these requests, and IIS alone would take 100 MB
    [Fact]
    public async Task EveryAction_AnyRequest_MayOnlyBeSmall()
    {
        await using TestBackend backend = await TestBackend.StartAsync();

        List<long?> limits = backend.Endpoints
            .Where(endpoint => endpoint.Metadata.GetMetadata<ControllerActionDescriptor>()?.ControllerTypeInfo == typeof(AccountController))
            .Select(endpoint => endpoint.Metadata.GetMetadata<IRequestSizeLimitMetadata>()?.MaxRequestBodySize)
            .ToList();

        Assert.NotEmpty(limits);
        Assert.All(limits, limit => Assert.Equal(AuthenticationConstants.MaxRequestSize, limit));
    }

    // A new account can't log in until it is approved, and the secret key it gets back is the only way to reset its password
    [Fact]
    public async Task Register_NewName_ReturnsTheSecretKeyAndWaitsForApproval()
    {
        await using TestBackend backend = await TestBackend.StartAsync(remoteIpAddress: IPAddress.Parse("203.0.113.7"));
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.PostAsync("/api/Account/Register", TestBackend.RegisterForm("kecske"), TestContext.Current.CancellationToken);
        using HttpResponseMessage login = await TestBackend.LoginAsync(client, "kecske");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        string? secretKey = (await JsonResponses.ContentOfAsync(response)).GetString();
        Assert.True(Guid.TryParse(secretKey, out _));
        Account account = Assert.Single(backend.Accounts);
        Assert.Equal("kecske", account.UserName);
        Assert.Equal((byte) RegistrationStatusEnum.Waiting, account.RegistrationStatus);
        Assert.Equal("203.0.113.7", account.RegistrationIpAddress);
        Assert.Equal(HttpStatusCode.Unauthorized, login.StatusCode);

        using HttpResponseMessage reset = await client.PutAsync("/api/Account/ResetPassword", ResetForm("kecske", secretKey!, NewPassword), TestContext.Current.CancellationToken);
        string? newSecretKey = (await JsonResponses.ContentOfAsync(reset)).GetString();
        Assert.True(Guid.TryParse(newSecretKey, out _));
        Assert.NotEqual(secretKey, newSecretKey);
    }

    // Not even whether the name is taken. Without a code in the settings none is right, an empty one included
    [Theory]
    [InlineData(TestBackend.RegistrationCode, "correct horse", "The registration code is incorrect.")]
    [InlineData("", "correct horse", "The registration code is incorrect.")]
    [InlineData("", "", "The RegistrationCode field is required.")]
    public async Task Register_WrongCode_Answers400AndTellsNothingElse(string rightCode, string code, string expectedError)
    {
        await using TestBackend backend = await TestBackend.StartAsync(settings: new Dictionary<string, string?> { [ConfigurationKeys.RegistrationCodeKey] = rightCode });
        _ = await backend.AddAccountAsync("kecske");
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage taken = await client.PostAsync("/api/Account/Register", TestBackend.RegisterForm("kecske", registrationCode: code), TestContext.Current.CancellationToken);
        using HttpResponseMessage free = await client.PostAsync("/api/Account/Register", TestBackend.RegisterForm("anna", registrationCode: code), TestContext.Current.CancellationToken);

        Assert.Equal([HttpStatusCode.BadRequest, HttpStatusCode.BadRequest], new[] { taken.StatusCode, free.StatusCode });
        Assert.Equal(expectedError, await JsonResponses.ErrorOfAsync(taken));
        Assert.Equal(expectedError, await JsonResponses.ErrorOfAsync(free));
        _ = Assert.Single(backend.Accounts);
    }

    // The cookie has the roles of the login, but the account's present ones count
    [Fact]
    public async Task Request_RolesChangedSinceTheLogin_CountsWithTheNewOnes()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = await backend.AddLoggedInAccountAsync("anna");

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
        string secretKey = await backend.AddAccountAsync("anna");
        using HttpClient client = backend.CreateClient();
        using HttpClient other = await backend.CreateLoggedInClientAsync("anna");
        using HttpResponseMessage login = await TestBackend.LoginAsync(client, "anna", rememberMe: true);
        TestBackend.KeepCookie(client, login);
        clock.Advance(TimeSpan.FromHours(1));

        using HttpResponseMessage change = await client.PutAsync("/api/Account/ChangePassword", OwnForm(TestBackend.Password), TestContext.Current.CancellationToken);
        TestBackend.KeepCookie(client, change);
        HttpStatusCode own = await StatusOfARequestAsync(client);
        HttpStatusCode elsewhere = await StatusOfARequestAsync(other);
        using HttpResponseMessage reset = await other.PutAsync("/api/Account/ResetPassword", ResetForm("anna", secretKey, TestBackend.Password), TestContext.Current.CancellationToken);
        HttpStatusCode ownAfterTheReset = await StatusOfARequestAsync(client);
        using HttpResponseMessage newLogin = await TestBackend.LoginAsync(client, "anna");

        Assert.Contains("expires=Thu, 07 Jan 2027 08:00:00 GMT", TestBackend.GetCookie(change), StringComparison.OrdinalIgnoreCase);
        Assert.Equal(HttpStatusCode.OK, own);
        Assert.Equal(HttpStatusCode.Unauthorized, elsewhere);
        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, ownAfterTheReset);

        // An ended cookie sent along with a login doesn't get in the way of the new one
        Assert.DoesNotContain("expires=Thu, 01 Jan 1970", TestBackend.GetCookie(newLogin), StringComparison.OrdinalIgnoreCase);

        static async Task<HttpStatusCode> StatusOfARequestAsync(HttpClient client)
        {
            using HttpResponseMessage response = await client.GetAsync("/api/FileDirectory/GetCategories", TestContext.Current.CancellationToken);
            return response.StatusCode;
        }
    }

    // An answer that deletes the cookie could arrive after a password change's, which has just set the new one
    [Fact]
    public async Task Request_RejectedSinceTheLogin_Answers401AndLeavesTheCookie()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = await backend.AddLoggedInAccountAsync("anna");
        backend.Accounts[0].RegistrationStatus = (byte) RegistrationStatusEnum.Rejected;

        using HttpResponseMessage response = await client.GetAsync("/api/Account/GetLoggedInAccount", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.False(response.Headers.Contains("Set-Cookie"));
    }

    [Fact]
    public async Task Logout_LoggedIn_TellsTheBrowserToDeleteTheCookie()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = await backend.AddLoggedInAccountAsync("kecske");

        using HttpResponseMessage response = await client.PostAsync("/api/Account/Logout", null, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("You have been logged out!", await JsonResponses.MessageOfAsync(response));
        string cookie = TestBackend.GetCookie(response);
        Assert.StartsWith($"{AuthenticationConstants.CookieName}=;", cookie);
        Assert.Contains("expires=Thu, 01 Jan 1970", cookie, StringComparison.OrdinalIgnoreCase);
    }

    // An admin gives a user who lost the key a new one
    [Fact]
    public async Task GenerateNewSecretKey_Admin_ReturnsANewKeyThatResetsThePassword()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("kecske", "Admin");
        string oldKey = await backend.AddAccountAsync("anna");
        using HttpClient admin = await backend.CreateLoggedInClientAsync("kecske");

        using HttpResponseMessage response = await admin.PutAsync("/api/Account/GenerateNewSecretKey/2", null, TestContext.Current.CancellationToken);
        string? newKey = (await JsonResponses.ContentOfAsync(response)).GetString();
        using HttpResponseMessage oldKeyReset = await admin.PutAsync("/api/Account/ResetPassword", ResetForm("anna", oldKey, NewPassword), TestContext.Current.CancellationToken);
        using HttpResponseMessage newKeyReset = await admin.PutAsync("/api/Account/ResetPassword", ResetForm("anna", newKey!, NewPassword), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(Guid.TryParse(newKey, out _));
        Assert.Equal(HttpStatusCode.BadRequest, oldKeyReset.StatusCode);
        Assert.Equal(HttpStatusCode.OK, newKeyReset.StatusCode);
    }

    // Their own, whose key takes the password on the profile page, or another admin's
    [Theory]
    [InlineData(1, "kecske")]
    [InlineData(2, "anna")]
    public async Task GenerateNewSecretKey_AdminsAccount_Answers400AndKeepsTheKey(int accountId, string userName)
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        string[] keys = [await backend.AddAccountAsync("kecske", "Admin"), await backend.AddAccountAsync("anna", "Admin")];
        using HttpClient admin = await backend.CreateLoggedInClientAsync("kecske");

        using HttpResponseMessage response = await admin.PutAsync($"/api/Account/GenerateNewSecretKey/{accountId}", null, TestContext.Current.CancellationToken);
        using HttpResponseMessage reset = await admin.PutAsync("/api/Account/ResetPassword", ResetForm(userName, keys[accountId - 1], NewPassword), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
    }

    [Fact]
    public async Task ChangePasswordAndGenerateOwnSecretKey_RightPassword_ChangeTheLoggedInAccount()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("kecske", "Admin");
        using HttpClient client = await backend.AddLoggedInAccountAsync("anna");

        using HttpResponseMessage change = await client.PutAsync("/api/Account/ChangePassword", OwnForm(TestBackend.Password), TestContext.Current.CancellationToken);
        TestBackend.KeepCookie(client, change);
        using HttpResponseMessage newKey = await client.PutAsync("/api/Account/GenerateOwnSecretKey", OwnForm(NewPassword), TestContext.Current.CancellationToken);
        using HttpResponseMessage login = await TestBackend.LoginAsync(client, "anna", NewPassword);
        using HttpResponseMessage otherLogin = await TestBackend.LoginAsync(client, "kecske");

        Assert.Equal("Your password has been changed!", await JsonResponses.MessageOfAsync(change));
        Assert.True(Guid.TryParse((await JsonResponses.ContentOfAsync(newKey)).GetString(), out _));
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
        using HttpClient client = await backend.AddLoggedInAccountAsync("anna");

        for (int attempt = 1; attempt < RateLimitPolicies.AuthenticationPermitLimit; attempt++)
        {
            using HttpResponseMessage wrong = await client.PutAsync(address, OwnForm("wrong password"), TestContext.Current.CancellationToken);
            Assert.Equal(HttpStatusCode.BadRequest, wrong.StatusCode);
            Assert.Equal("Your current password is incorrect.", await JsonResponses.ErrorOfAsync(wrong));
        }

        using HttpResponseMessage right = await client.PutAsync(address, OwnForm(TestBackend.Password), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.TooManyRequests, right.StatusCode);
    }

    // The roles to choose from come by name; the saved account can log in with the ones it got
    [Fact]
    public async Task UpdateAccount_Admin_ApprovesAnotherAccountWithItsRoles()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        backend.Roles.AddRange([new Role { Name = "Friends" }, new Role { Name = "Admin" }, new Role { Name = "Family" }]);
        _ = await backend.AddAccountAsync("kecske", "Admin");
        _ = await backend.AddAccountAsync("anna");
        backend.Accounts[1].RegistrationStatus = (byte) RegistrationStatusEnum.Waiting;
        using HttpClient admin = await backend.CreateLoggedInClientAsync("kecske");

        using HttpResponseMessage roles = await admin.GetAsync("/api/Role/GetRoles", TestContext.Current.CancellationToken);
        using HttpResponseMessage response = await admin.PutAsync(
            "/api/Account/UpdateAccount/2", UpdateForm(RegistrationStatusEnum.Approved, "Family", "Friends"), TestContext.Current.CancellationToken);
        using HttpResponseMessage login = await TestBackend.LoginAsync(admin, "anna");

        string?[] allRoles = ["Admin", "Family", "Friends"];
        Assert.Equal(allRoles, (await JsonResponses.ContentOfAsync(roles)).EnumerateArray().Select(role => role.GetString()));
        Assert.Equal("The account has been saved.", await JsonResponses.MessageOfAsync(response));
        string?[] chosenRoles = ["Family", "Friends"];
        JsonElement account = await JsonResponses.ContentOfAsync(login);
        Assert.Equal(chosenRoles, account.GetProperty("roles").EnumerateArray().Select(role => role.GetString()).Order(StringComparer.Ordinal));
    }

    // Admins are made and changed only in the database: their own account, another admin's, and one that would become an admin's
    [Theory]
    [InlineData(1, "Family")]
    [InlineData(2, "Family")]
    [InlineData(3, "Admin")]
    public async Task UpdateAccount_AdminsAccountOrRole_Answers400AndChangesNothing(int accountId, string roleName)
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        backend.Roles.AddRange([new Role { Name = "Admin" }, new Role { Name = "Family" }]);
        using HttpClient admin = await backend.AddLoggedInAccountAsync("kecske", "Admin");
        _ = await backend.AddAccountAsync("anna", "Admin");
        _ = await backend.AddAccountAsync("zoli", "Family");

        using HttpResponseMessage response = await admin.PutAsync(
            $"/api/Account/UpdateAccount/{accountId}", UpdateForm(RegistrationStatusEnum.Rejected, roleName), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("An admin's account can't be made or changed here.", await JsonResponses.ErrorOfAsync(response));
        Assert.Equal(["Admin", "Admin", "Family"], backend.Accounts.Select(account => Assert.Single(account.Roles).Name));
        Assert.All(backend.Accounts, account => Assert.Equal((byte) RegistrationStatusEnum.Approved, account.RegistrationStatus));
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
        return new FormUrlEncodedContent([new("currentPasswordForChange", password), new("newPassword", NewPassword), new("currentPasswordForSecretKey", password)]);
    }

    private static FormUrlEncodedContent ResetForm(string userName, string secretKey, string password)
    {
        return new FormUrlEncodedContent([new("UserName", userName), new("SecretKey", secretKey), new("Password", password)]);
    }
}
