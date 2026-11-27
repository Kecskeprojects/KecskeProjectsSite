using Backend.Interface.SystemServices;
using DatabaseORM.Model;
using NSubstitute;
using System.Net;
using System.Runtime.Versioning;
using Tests.Common.Tools;

namespace Tests.Integration.Pipeline;

// The RDP whitelist page's request, through the real controller and FirewallApiService; the rules are TestBackend's
// substitutes, so nothing reaches this PC's firewall
[SupportedOSPlatform("windows")]
[Collection(MapsterGlobalSettingsCollection.Name)]
public class SecurityTests
{
    private const string Password = "correct horse";
    private const string AddAddress = "/api/Security/AddAddressToRule";

    [Fact]
    public async Task AddAddressToRule_NotLoggedIn_Answers401AndChangesNothing()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.PostAsync($"{AddAddress}?address=1.2.3.4", null, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        AssertNothingWhitelisted(backend);
    }

    [Fact]
    public async Task AddAddressToRule_NotAnAdmin_Answers403AndChangesNothing()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("anna", Password, "Family");
        using HttpClient client = await backend.CreateLoggedInClientAsync("anna", Password);

        using HttpResponseMessage response = await client.PostAsync($"{AddAddress}?address=1.2.3.4", null, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        AssertNothingWhitelisted(backend);
    }

    [Fact]
    public async Task AddAddressToRule_AdminWithAnAddress_WhitelistsItForTheAccount()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = await LoggedInAdminAsync(backend);

        using HttpResponseMessage response = await client.PostAsync($"{AddAddress}?address=%201.2.3.4%20", null, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Firewall rule updated successfully.", await JsonResponses.MessageOf(response));
        PermittedIpAddress row = Assert.Single(backend.PermittedIpAddresses);
        Assert.Equal((1, "1.2.3.4"), (row.AccountId, row.IpAddress));
        Assert.Equal("127.0.0.1,1.2.3.4", backend.TcpRule.RemoteAddresses);
        Assert.Equal("127.0.0.1,1.2.3.4", backend.UdpRule.RemoteAddresses);
    }

    // The page sends no address when the field is empty, so the caller's own is whitelisted. Behind a dual-stack
    // listener an IPv4 caller shows up as ::ffff:1.2.3.4, which the firewall wouldn't match
    [Fact]
    public async Task AddAddressToRule_NoAddress_WhitelistsTheCallersAsIPv4()
    {
        await using TestBackend backend = await TestBackend.StartAsync(remoteIpAddress: IPAddress.Parse("::ffff:5.6.7.8"));
        using HttpClient client = await LoggedInAdminAsync(backend);

        using HttpResponseMessage response = await client.PostAsync(AddAddress, null, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("5.6.7.8", Assert.Single(backend.PermittedIpAddresses).IpAddress);
        Assert.Equal("127.0.0.1,5.6.7.8", backend.TcpRule.RemoteAddresses);
    }

    [Fact]
    public async Task AddAddressToRule_NoAddressAndNoCallerAddress_Answers400()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = await LoggedInAdminAsync(backend);

        using HttpResponseMessage response = await client.PostAsync(AddAddress, null, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("IP address cannot be determined!", await JsonResponses.ErrorOf(response));
        AssertNothingWhitelisted(backend);
    }

    [Fact]
    public async Task AddAddressToRule_AddressWindowsWouldReject_Answers400WithTheReason()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = await LoggedInAdminAsync(backend);

        using HttpResponseMessage response = await client.PostAsync($"{AddAddress}?address=1.2.3.04", null, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("'1.2.3.04' is not an IPv4 address. Only IPv4 addresses can be whitelisted.", await JsonResponses.ErrorOf(response));
        AssertNothingWhitelisted(backend);
    }

    [Fact]
    public async Task AddAddressToRule_FirewallChangeFails_Answers500()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = backend.FirewallRules.ChangeWhitelistRules(Arg.Any<WhitelistRuleChange>()).Returns(false);
        using HttpClient client = await LoggedInAdminAsync(backend);

        using HttpResponseMessage response = await client.PostAsync($"{AddAddress}?address=1.2.3.4", null, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Equal("Failed to update firewall rule.", await JsonResponses.ErrorOf(response));
    }

    private static async Task<HttpClient> LoggedInAdminAsync(TestBackend backend)
    {
        _ = await backend.AddAccountAsync("kecske", Password, "Admin");
        return await backend.CreateLoggedInClientAsync("kecske", Password);
    }

    private static void AssertNothingWhitelisted(TestBackend backend)
    {
        Assert.Empty(backend.PermittedIpAddresses);
        _ = backend.FirewallRules.DidNotReceiveWithAnyArgs().ChangeWhitelistRules(default!);
    }
}
