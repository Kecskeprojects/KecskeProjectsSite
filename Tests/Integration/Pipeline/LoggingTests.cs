using Backend.Constants;
using System.Net;
using System.Text.RegularExpressions;
using Tests.Common.Tools;

namespace Tests.Integration.Pipeline;

// With the levels of the production settings: the site's own entries from Information up, the packages' from Warning
[Collection(MapsterGlobalSettingsCollection.Name)]
public partial class LoggingTests
{
    private const string NewPassword = "new correct horse";

    private static readonly Dictionary<string, string?> productionLevels = new()
    {
        ["Logging:FileLogger:LogLevel:Default"] = "Warning",
        ["Logging:FileLogger:LogLevel:Backend"] = "Information"
    };

    [Fact]
    public async Task Change_ByAnAdmin_IsLoggedWithWhoDidIt()
    {
        await using TestBackend backend = await StartAsync();
        backend.ShareFileDirectory("Videos", "Admin");
        backend.Roles.Add(new() { RoleId = 1, Name = "Family" });
        _ = await backend.AddAccountAsync("anna");
        using HttpClient admin = await backend.AddLoggedInAccountAsync("kecske", "Admin");
        _ = backend.TakeLogEntries();

        await SendAsync(admin, "PUT", "Account/UpdateAccount/1", ("registrationStatus", "Approved"), ("roles", "Family"));
        await SendAsync(admin, "PUT", "Account/GenerateNewSecretKey/1");
        await SendAsync(admin, "PUT", "FileDirectory/SaveFileDirectoryRow/Videos", ("roles", "Family"));
        await SendAsync(admin, "DELETE", "FileDirectory/RemoveFileDirectoryRow/Videos");
        await SendAsync(admin, "POST", "Security/AddToRDPWhitelist", ("currentPassword", TestBackend.Password));
        await SendAsync(admin, "DELETE", "Security/RemoveFromRDPWhitelist?address=203.0.113.7");
        await SendAsync(admin, "POST", "Security/AddToServerBlocklist?address=1.2.3.4");
        await SendAsync(admin, "DELETE", "Security/RemoveFromServerBlocklist?address=1.2.3.4");

        string[] expected =
        [
            "Account 1 was saved as Approved with the roles 'Family'",
            "A new secret key for account 1 was made",
            "The file directory 'Videos' was shared with the roles 'Family'",
            "The row of the file directory 'Videos' was removed",
            "203.0.113.7 was added to the RDP whitelist",
            "203.0.113.7 was removed from the RDP whitelist",
            "1.2.3.4 was added to the server blocklist",
            "1.2.3.4 was removed from the server blocklist",
        ];
        Assert.Equal(expected.Select(text => $"{text} by 'kecske' (account 2) at 203.0.113.7"), TakeTexts(backend));
    }

    [Fact]
    public async Task Change_OfTheOwnAccount_IsLoggedWithTheAddress()
    {
        await using TestBackend backend = await StartAsync();
        string secretKey = await backend.AddAccountAsync("anna");
        using HttpClient visitor = backend.CreateClient();

        await SendAsync(visitor, "POST", "Account/Register", ("username", "peter"), ("password", NewPassword), ("registrationCode", TestBackend.RegistrationCode));
        await SendAsync(visitor, "PUT", "Account/ResetPassword", ("username", "anna"), ("secretKey", secretKey), ("password", TestBackend.Password));
        using HttpClient anna = await backend.CreateLoggedInClientAsync("anna");
        await SendAsync(anna, "PUT", "Account/GenerateOwnSecretKey", ("currentPasswordForSecretKey", TestBackend.Password));
        await SendAsync(anna, "PUT", "Account/ChangePassword", ("currentPasswordForChange", TestBackend.Password), ("newPassword", NewPassword));

        string[] expected =
        [
            "The account 'peter' was registered by someone not logged in at 203.0.113.7",
            "The password of 'anna' was reset by someone not logged in at 203.0.113.7",
            "'anna' (account 1) logged in at 203.0.113.7",
            "A new secret key for the own account was made by 'anna' (account 1) at 203.0.113.7",
            "The own password was changed by 'anna' (account 1) at 203.0.113.7",
        ];
        Assert.Equal(expected, TakeTexts(backend));
    }

    [Fact]
    public async Task Upload_InTwoChunks_IsLoggedOnceItIsComplete()
    {
        await using TestBackend backend = await StartAsync();
        backend.ShareFileDirectory("Videos");
        using HttpClient client = await backend.AddLoggedInAccountAsync("anna");
        _ = backend.TakeLogEntries();

        foreach (int offset in new[] { 0, 5 })
        {
            using ByteArrayContent chunk = new(new byte[5]);
            using HttpResponseMessage response = await client.PostAsync(
                $"/api/File/Upload/Videos?fileName=a.bin&offset={offset}&totalSize=10",
                chunk,
                TestContext.Current.CancellationToken);
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        }

        Assert.Equal(["'a.bin' (10 bytes) was uploaded to 'Videos' by 'anna' (account 1) at 203.0.113.7"], TakeTexts(backend));
    }

    // Otherwise a flood of them would fill the log
    [Fact]
    public async Task Request_AnybodyCanSendWithoutLimit_IsNotLogged()
    {
        await using TestBackend backend = await StartAsync();
        using HttpClient visitor = backend.CreateClient();
        for (int attempt = 0; attempt < RateLimitPolicies.AuthenticationPermitLimit; attempt++)
        {
            using HttpResponseMessage allowed = await TestBackend.LoginAsync(visitor, "nobody", "wrong password");
        }

        Assert.Equal(RateLimitPolicies.AuthenticationPermitLimit, backend.TakeLogEntries().Count);

        using HttpResponseMessage overTheLimit = await TestBackend.LoginAsync(visitor, "nobody", "wrong password");
        using HttpResponseMessage logout = await visitor.PostAsync("/api/Account/Logout", null, TestContext.Current.CancellationToken);
        visitor.DefaultRequestHeaders.Add("Sec-Fetch-Site", "cross-site");
        using HttpResponseMessage fromAnotherSite = await visitor.PostAsync("/api/Account/Logout", null, TestContext.Current.CancellationToken);

        Assert.Equal(
            [HttpStatusCode.TooManyRequests, HttpStatusCode.OK, HttpStatusCode.Forbidden],
            new[] { overTheLimit.StatusCode, logout.StatusCode, fromAnotherSite.StatusCode });
        Assert.Empty(backend.TakeLogEntries());
    }

    private static Task<TestBackend> StartAsync()
    {
        return TestBackend.StartAsync(settings: productionLevels, remoteIpAddress: IPAddress.Parse("203.0.113.7"));
    }

    private static async Task SendAsync(HttpClient client, string method, string address, params (string Name, string Value)[] form)
    {
        using HttpRequestMessage request = new(new HttpMethod(method), $"/api/{address}")
        {
            Content = new FormUrlEncodedContent(form.Select(field => KeyValuePair.Create(field.Name, field.Value)))
        };
        using HttpResponseMessage response = await client.SendAsync(request, TestContext.Current.CancellationToken);
        Assert.Equal((address, HttpStatusCode.OK), (address, response.StatusCode));
    }

    // Without the time, the level and the category in front of each
    private static List<string> TakeTexts(TestBackend backend)
    {
        return backend.TakeLogEntries().Select(entry => EntryStart().Replace(entry.Content, "")).ToList();
    }

    [GeneratedRegex(@"^\[.*\n\t+ ")]
    private static partial Regex EntryStart();
}
