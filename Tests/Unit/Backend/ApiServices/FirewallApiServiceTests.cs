using Backend.ApiServices;
using Backend.Communication.Internal;
using Backend.Interface.SystemServices;
using DatabaseORM.Constants;
using DatabaseORM.Interface.Repository;
using DatabaseORM.Mapping.MappingProfiles;
using DatabaseORM.Model;
using DatabaseORM.Service;
using Mapster;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Time.Testing;
using NetFwTypeLib;
using NSubstitute;
using Tests.Common.Tools;
using Tests.Mocks.Database;
using Tests.Mocks.Firewall;

namespace Tests.Unit.Backend.ApiServices;

// Whitelisting and expiry over a fake table and two substitute rules, the way FirewallRuleService runs a change on the
// TCP and the UDP rule. Addresses are whitelisted for 60 minutes
[Collection(MapsterGlobalSettingsCollection.Name)]
public class FirewallApiServiceTests
{
    private static readonly DateTimeOffset now = new(2026, 11, 27, 12, 0, 0, TimeSpan.Zero);

    private readonly IGenericRepository<PermittedIpAddress> repository = Substitute.For<IGenericRepository<PermittedIpAddress>>();
    private readonly List<PermittedIpAddress> rows;
    private readonly IGenericRepository<BlockedIpAddress> blockedRepository = Substitute.For<IGenericRepository<BlockedIpAddress>>();
    private readonly List<BlockedIpAddress> blockedRows;
    private readonly IFirewallRuleService firewallRules = Substitute.For<IFirewallRuleService>();
    private readonly INetFwRule tcpRule = FirewallFakes.RuleWith("127.0.0.1");
    private readonly INetFwRule udpRule = FirewallFakes.RuleWith("127.0.0.1");
    private readonly FirewallApiService service;

    public FirewallApiServiceTests()
    {
        MappingConfiguration.RegisterMappings(TypeAdapterConfig.GlobalSettings);
        rows = repository.HasRows();
        blockedRows = blockedRepository.HasRows();
        firewallRules.ChangesRules(tcpRule, udpRule);

        IConfiguration configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { [ConfigurationKeys.RDPAccessExpirationMinutesKey] = "60" })
            .Build();
        service = new FirewallApiService(
            new PermittedIpAddressService(repository),
            new BlockedIpAddressService(blockedRepository),
            firewallRules,
            NullLogger<FirewallApiService>.Instance,
            configuration,
            new FakeTimeProvider(now));
    }

    #region AddRDPRule
    [Fact]
    public async Task AddRDPRule_InvalidAddress_Throws400AndChangesNothing()
    {
        ApiException exception = await Assert.ThrowsAsync<ApiException>(() => service.AddRDPRule(1, "1.2.3.04"));

        Assert.Equal(StatusCodes.Status400BadRequest, exception.StatusCode);
        Assert.Empty(rows);
        _ = firewallRules.DidNotReceiveWithAnyArgs().ChangeWhitelistRules(default!);
    }

    // The row comes first: one without a firewall entry expires harmlessly, a firewall entry without a row never would
    [Fact]
    public async Task AddRDPRule_ValidAddress_SavesItsExpiryThenWhitelistsIt()
    {
        int rowsWhenTheRulesChanged = -1;
        firewallRules.When(rules => rules.ChangeWhitelistRules(Arg.Any<WhitelistRuleChange>())).Do(_ => rowsWhenTheRulesChanged = rows.Count);

        Assert.True(await service.AddRDPRule(1, "1.2.3.4"));

        PermittedIpAddress row = Assert.Single(rows);
        Assert.Equal((1, "1.2.3.4", now.UtcDateTime.AddMinutes(60)), (row.AccountId, row.IpAddress, row.ExpiresOnUtc));
        Assert.Equal(1, rowsWhenTheRulesChanged);
        Assert.Equal("127.0.0.1,1.2.3.4", tcpRule.RemoteAddresses);
        Assert.Equal("127.0.0.1,1.2.3.4", udpRule.RemoteAddresses);
    }

    [Fact]
    public async Task AddRDPRule_FirewallChangeFails_ReturnsFalseAndKeepsTheRowToExpire()
    {
        _ = firewallRules.ChangeWhitelistRules(Arg.Any<WhitelistRuleChange>()).Returns(false);

        Assert.False(await service.AddRDPRule(1, "1.2.3.4"));

        _ = Assert.Single(rows);
    }
    #endregion

    // Neither the time it has left nor an open connection keeps it, unlike at the expiry
    [Fact]
    public async Task RemoveRDPRule_ConnectedAddressWithTimeLeft_LeavesTheRulesAndTheTable()
    {
        AddRows(("1.1.1.1", now.AddMinutes(30)), ("2.2.2.2", now.AddMinutes(30)));
        WhitelistInTheRules("1.1.1.1", "2.2.2.2");
        _ = firewallRules.GetConnectedRdpAddresses().Returns(_ => ["1.1.1.1"]);

        Assert.True(await service.RemoveRDPRule("1.1.1.1"));

        Assert.Equal("2.2.2.2", Assert.Single(rows).IpAddress);
        Assert.Equal("2.2.2.2", tcpRule.RemoteAddresses);
        Assert.Equal("2.2.2.2", udpRule.RemoteAddresses);
    }

    #region RemoveExpiredRDPRules
    [Fact]
    public async Task RemoveExpiredRDPRules_ExpiredAddress_LeavesTheRulesAndTheTable()
    {
        AddRows(("1.1.1.1", now.AddMinutes(-1)), ("2.2.2.2", now.AddMinutes(30)));
        WhitelistInTheRules("1.1.1.1", "2.2.2.2");

        Assert.True(await service.RemoveExpiredRDPRules());

        Assert.Equal("2.2.2.2", Assert.Single(rows).IpAddress);
        Assert.Equal("2.2.2.2", tcpRule.RemoteAddresses);
        Assert.Equal("2.2.2.2", udpRule.RemoteAddresses);
    }

    // Closing the firewall on an open session ends it shortly after
    [Fact]
    public async Task RemoveExpiredRDPRules_ExpiredAddressWithAnOpenConnection_StaysUntilTheConnectionEnds()
    {
        AddRows(("1.1.1.1", now.AddMinutes(-1)));
        WhitelistInTheRules("1.1.1.1");
        _ = firewallRules.GetConnectedRdpAddresses().Returns(_ => ["1.1.1.1"]);

        Assert.True(await service.RemoveExpiredRDPRules());

        _ = Assert.Single(rows);
        Assert.Equal("1.1.1.1", tcpRule.RemoteAddresses);
        _ = firewallRules.DidNotReceiveWithAnyArgs().ChangeWhitelistRules(default!);
    }

    [Fact]
    public async Task RemoveExpiredRDPRules_NothingExpired_LeavesTheFirewallAlone()
    {
        AddRows(("1.1.1.1", now.AddMinutes(1)));

        Assert.True(await service.RemoveExpiredRDPRules());

        _ = Assert.Single(rows);
        _ = firewallRules.DidNotReceiveWithAnyArgs().ChangeWhitelistRules(default!);
    }

    // The rules change first, so the rows stay for the next run to try again
    [Fact]
    public async Task RemoveExpiredRDPRules_FirewallChangeFails_KeepsTheRowsForTheNextRun()
    {
        AddRows(("1.1.1.1", now.AddMinutes(-1)));
        _ = firewallRules.ChangeWhitelistRules(Arg.Any<WhitelistRuleChange>()).Returns(false);

        Assert.False(await service.RemoveExpiredRDPRules());

        _ = Assert.Single(rows);
    }
    #endregion

    #region Blocklist
    [Theory]
    [InlineData("1.2.3.04")]
    [InlineData("5.6.7.8")]
    public async Task BlockAddress_InvalidOrTheCallersOwn_Throws400AndChangesNothing(string ipAddress)
    {
        ApiException exception = await Assert.ThrowsAsync<ApiException>(() => service.BlockAddress(1, ipAddress, "5.6.7.8"));

        Assert.Equal(StatusCodes.Status400BadRequest, exception.StatusCode);
        Assert.Empty(blockedRows);
        _ = firewallRules.DidNotReceiveWithAnyArgs().SetBlockedAddresses(default!);
    }

    // The rule gets all the addresses in the table, so the row comes first, and stays when the rule fails
    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task BlockAddress_ValidAddress_SavesItThenSetsTheRuleFromTheTable(bool isRuleChanged)
    {
        Block("1.1.1.1");
        List<string> addresses = AddressesGivenToTheRule(isRuleChanged);

        Assert.Equal(isRuleChanged, await service.BlockAddress(1, "2.2.2.2", "5.6.7.8"));

        Assert.Equal(["1.1.1.1", "2.2.2.2"], addresses.Order(StringComparer.Ordinal));
        Assert.Equal(["1.1.1.1", "2.2.2.2"], blockedRows.Select(row => row.IpAddress));
    }

    [Fact]
    public async Task UnblockAddress_BlockedAddress_LeavesTheRuleAndTheTable()
    {
        Block("1.1.1.1", "2.2.2.2");
        List<string> addresses = AddressesGivenToTheRule(isRuleChanged: true);

        Assert.True(await service.UnblockAddress("1.1.1.1"));

        Assert.Equal(["2.2.2.2"], addresses);
        Assert.Equal("2.2.2.2", Assert.Single(blockedRows).IpAddress);
    }

    // Without its row the page wouldn't show it, so nobody could try again
    [Fact]
    public async Task UnblockAddress_FirewallChangeFails_KeepsTheRow()
    {
        Block("1.1.1.1");
        _ = AddressesGivenToTheRule(isRuleChanged: false);

        Assert.False(await service.UnblockAddress("1.1.1.1"));

        _ = Assert.Single(blockedRows);
    }

    private void Block(params string[] ipAddresses)
    {
        blockedRows.AddRange(ipAddresses.Select(ipAddress => new BlockedIpAddress { IpAddress = ipAddress }));
    }

    // Filled when the rule is set
    private List<string> AddressesGivenToTheRule(bool isRuleChanged)
    {
        List<string> addresses = [];
        _ = firewallRules.SetBlockedAddresses(Arg.Do<List<string>>(addresses.AddRange)).Returns(isRuleChanged);
        return addresses;
    }
    #endregion

    // A whitelisting writes the table and then the rules, which hold the whole address list; an expiry run in between
    // could undo half of it. The lock is static, because the service is scoped
    [Fact]
    public async Task RemoveExpiredRDPRules_DuringAWhitelisting_WaitsForItToFinish()
    {
        using ManualResetEventSlim rulesBeingChanged = new();
        using ManualResetEventSlim releaseTheRules = new();
        _ = firewallRules.ChangeWhitelistRules(Arg.Any<WhitelistRuleChange>()).Returns(call =>
        {
            rulesBeingChanged.Set();
            _ = releaseTheRules.Wait(TimeSpan.FromSeconds(10), TestContext.Current.CancellationToken);
            return true;
        });
        Task<bool> whitelisting = Task.Run(() => service.AddRDPRule(1, "1.2.3.4"), TestContext.Current.CancellationToken);
        Assert.True(rulesBeingChanged.Wait(TimeSpan.FromSeconds(5), TestContext.Current.CancellationToken));
        int callsBefore = repository.ReceivedCalls().Count();

        Task<bool> expiry = Task.Run(service.RemoveExpiredRDPRules, TestContext.Current.CancellationToken);
        await Task.Delay(200, TestContext.Current.CancellationToken);

        Assert.False(expiry.IsCompleted);
        Assert.Equal(callsBefore, repository.ReceivedCalls().Count());

        releaseTheRules.Set();
        Assert.True(await whitelisting);
        Assert.True(await expiry);
        Assert.True(repository.ReceivedCalls().Count() > callsBefore);
    }

    private void AddRows(params (string IpAddress, DateTimeOffset ExpiresOn)[] entries)
    {
        foreach ((string ipAddress, DateTimeOffset expiresOn) in entries)
        {
            rows.Add(new PermittedIpAddress { PermittedIpAddressId = rows.Count + 1, AccountId = 1, IpAddress = ipAddress, ExpiresOnUtc = expiresOn.UtcDateTime });
        }
    }

    private void WhitelistInTheRules(params string[] ipAddresses)
    {
        tcpRule.RemoteAddresses = string.Join(',', ipAddresses);
        udpRule.RemoteAddresses = string.Join(',', ipAddresses);
    }
}
