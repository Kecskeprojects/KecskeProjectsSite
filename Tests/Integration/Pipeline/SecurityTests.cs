using DatabaseORM.Model;
using NSubstitute;
using System.Net;
using System.Text.Json;
using Tests.Common.Tools;

namespace Tests.Integration.Pipeline;

// The requests of the RDP whitelist's and the blocklist's page, through the real controller and FirewallApiService; the
// firewall is TestBackend's substitute, so nothing reaches this PC's
[Collection(MapsterGlobalSettingsCollection.Name)]
public class SecurityTests
{
    private const string Password = "correct horse";
    private const string AddAddress = "/api/Security/AddToRDPWhitelist";
    private const string RemoveAddress = "/api/Security/RemoveFromRDPWhitelist";
    private const string GetAddresses = "/api/Security/GetRDPWhitelist";
    private const string Block = "/api/Security/AddToServerBlocklist";
    private const string Unblock = "/api/Security/RemoveFromServerBlocklist";
    private const string GetBlocked = "/api/Security/GetServerBlocklist";

    [Fact]
    public async Task AddToRDPWhitelist_AdminWithAnAddress_WhitelistsItForTheAccount()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = await LoggedInAdminAsync(backend);

        using HttpResponseMessage response = await client.PostAsync($"{AddAddress}?address=%201.2.3.4%20", null, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Firewall rule updated successfully.", await JsonResponses.MessageOfAsync(response));
        PermittedIpAddress row = Assert.Single(backend.PermittedIpAddresses);
        Assert.Equal((1, "1.2.3.4"), (row.AccountId, row.IpAddress));
        backend.FirewallRules.Received(1).SetRDPWhitelist(Arg.Is<List<string>>(addresses => addresses.Single() == "1.2.3.4"));
    }

    // The page sends no address when the field is empty, so the caller's own is whitelisted. Behind a dual-stack
    // listener an IPv4 caller shows up as ::ffff:1.2.3.4, which the firewall wouldn't match
    [Fact]
    public async Task AddToRDPWhitelist_NoAddress_WhitelistsTheCallersAsIPv4()
    {
        await using TestBackend backend = await TestBackend.StartAsync(remoteIpAddress: IPAddress.Parse("::ffff:5.6.7.8"));
        using HttpClient client = await LoggedInAdminAsync(backend);

        using HttpResponseMessage response = await client.PostAsync(AddAddress, null, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("5.6.7.8", Assert.Single(backend.PermittedIpAddresses).IpAddress);
        backend.FirewallRules.Received(1).SetRDPWhitelist(Arg.Is<List<string>>(addresses => addresses.Single() == "5.6.7.8"));
    }

    [Fact]
    public async Task AddToRDPWhitelist_AddressWindowsWouldReject_Answers400WithTheReason()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = await LoggedInAdminAsync(backend);

        using HttpResponseMessage response = await client.PostAsync($"{AddAddress}?address=1.2.3.04", null, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("'1.2.3.04' is not an IPv4 address. Only IPv4 addresses can be whitelisted.", await JsonResponses.ErrorOfAsync(response));
        AssertNothingWhitelisted(backend);
    }

    [Fact]
    public async Task GetRDPWhitelist_Admin_GivesTheCallersAddressAndTheAllowedOnes()
    {
        await using TestBackend backend = await TestBackend.StartAsync(remoteIpAddress: IPAddress.Parse("::ffff:5.6.7.8"));
        using HttpClient client = await LoggedInAdminAsync(backend);
        backend.PermittedIpAddresses.Add(new PermittedIpAddress
        {
            IpAddress = "1.2.3.4",
            ExpiresOnUtc = new DateTime(2026, 12, 24, 12, 0, 0, DateTimeKind.Utc),
            Account = Assert.Single(backend.Accounts),
        });

        using HttpResponseMessage response = await client.GetAsync(GetAddresses, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        JsonElement content = await JsonResponses.ContentOfAsync(response);
        Assert.Equal("5.6.7.8", content.GetProperty("ownAddress").GetString());
        JsonElement entry = Assert.Single(content.GetProperty("addresses").EnumerateArray());
        Assert.Equal("1.2.3.4", entry.GetProperty("ipAddress").GetString());
        Assert.Equal("kecske", entry.GetProperty("userName").GetString());
        Assert.Equal("2026-12-24T12:00:00Z", entry.GetProperty("expiresOnUtc").GetString());
    }

    [Fact]
    public async Task RemoveFromRDPWhitelist_AllowedAddress_RemovesIt()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = await LoggedInAdminAsync(backend);
        using HttpResponseMessage added = await client.PostAsync($"{AddAddress}?address=1.2.3.4", null, TestContext.Current.CancellationToken);

        using HttpResponseMessage response = await client.DeleteAsync($"{RemoveAddress}?address=1.2.3.4", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("1.2.3.4 is no longer allowed.", await JsonResponses.MessageOfAsync(response));
        Assert.Empty(backend.PermittedIpAddresses);
        backend.FirewallRules.Received(1).SetRDPWhitelist(Arg.Is<List<string>>(addresses => addresses.Count == 0));
    }

    [Fact]
    public async Task AddToServerBlocklist_ThenRemoveFromIt_BlocksTheAddressForAsLong()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = await LoggedInAdminAsync(backend);

        using HttpResponseMessage blocked = await client.PostAsync($"{Block}?address=%201.2.3.4%20&rejectedAccountId=7", null, TestContext.Current.CancellationToken);

        Assert.Equal("The address is blocked.", await JsonResponses.MessageOfAsync(blocked));
        BlockedIpAddress row = Assert.Single(backend.BlockedIpAddresses);
        Assert.Equal((1, "1.2.3.4", 7), (row.BlockedByAccountId, row.IpAddress, row.RejectedAccountId));
        backend.FirewallRules.Received(1).SetServerBlocklist(Arg.Is<List<string>>(addresses => addresses.Single() == "1.2.3.4"));

        using HttpResponseMessage unblocked = await client.DeleteAsync($"{Unblock}?address=1.2.3.4", TestContext.Current.CancellationToken);

        Assert.Equal("1.2.3.4 is no longer blocked.", await JsonResponses.MessageOfAsync(unblocked));
        Assert.Empty(backend.BlockedIpAddresses);
        backend.FirewallRules.Received(1).SetServerBlocklist(Arg.Is<List<string>>(addresses => addresses.Count == 0));
    }

    // Behind a dual-stack listener the caller shows up as ::ffff:5.6.7.8, which must count as the same address
    [Fact]
    public async Task AddToServerBlocklist_TheCallersOwnAddress_Answers400AndBlocksNothing()
    {
        await using TestBackend backend = await TestBackend.StartAsync(remoteIpAddress: IPAddress.Parse("::ffff:5.6.7.8"));
        using HttpClient client = await LoggedInAdminAsync(backend);

        using HttpResponseMessage response = await client.PostAsync($"{Block}?address=5.6.7.8", null, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("This is your own address. Blocking it would lock you out.", await JsonResponses.ErrorOfAsync(response));
        AssertNothingBlocked(backend);
    }

    [Fact]
    public async Task GetServerBlocklist_Admin_GivesTheBlockedAddressesWithTheirAccounts()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = await LoggedInAdminAsync(backend);
        backend.BlockedIpAddresses.Add(new BlockedIpAddress
        {
            IpAddress = "1.2.3.4",
            CreatedOnUtc = new DateTime(2026, 12, 24, 12, 0, 0, DateTimeKind.Utc),
            BlockedByAccount = Assert.Single(backend.Accounts),
            RejectedAccountId = 7,
            RejectedAccount = new Account { UserName = "spam-bot" },
        });

        using HttpResponseMessage response = await client.GetAsync(GetBlocked, TestContext.Current.CancellationToken);

        JsonElement entry = Assert.Single((await JsonResponses.ContentOfAsync(response)).EnumerateArray());
        Assert.Equal("1.2.3.4", entry.GetProperty("ipAddress").GetString());
        Assert.Equal("kecske", entry.GetProperty("userName").GetString());
        Assert.Equal(7, entry.GetProperty("rejectedAccountId").GetInt32());
        Assert.Equal("spam-bot", entry.GetProperty("rejectedUserName").GetString());
        Assert.Equal("2026-12-24T12:00:00Z", entry.GetProperty("createdOnUtc").GetString());
    }

    private static async Task<HttpClient> LoggedInAdminAsync(TestBackend backend)
    {
        _ = await backend.AddAccountAsync("kecske", Password, "Admin");
        return await backend.CreateLoggedInClientAsync("kecske", Password);
    }

    private static void AssertNothingBlocked(TestBackend backend)
    {
        Assert.Empty(backend.BlockedIpAddresses);
        backend.FirewallRules.DidNotReceiveWithAnyArgs().SetServerBlocklist(default!);
    }

    private static void AssertNothingWhitelisted(TestBackend backend)
    {
        Assert.Empty(backend.PermittedIpAddresses);
        backend.FirewallRules.DidNotReceiveWithAnyArgs().SetRDPWhitelist(default!);
    }
}
