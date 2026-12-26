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
using NSubstitute;
using Tests.Common.Tools;
using Tests.Mocks.Database;

namespace Tests.Unit.Backend.ApiServices;

// Both lists over fake tables and a substitute firewall, which only keeps the addresses it was given last. Addresses are
// whitelisted for 60 minutes
[Collection(MapsterGlobalSettingsCollection.Name)]
public class FirewallApiServiceTests
{
    private static readonly DateTimeOffset now = new(2026, 11, 27, 12, 0, 0, TimeSpan.Zero);
    private static readonly UnauthorizedAccessException firewallError = new("Access is denied.");

    private readonly IGenericRepository<PermittedIpAddress> repository = Substitute.For<IGenericRepository<PermittedIpAddress>>();
    private readonly List<PermittedIpAddress> rows;
    private readonly IGenericRepository<BlockedIpAddress> blockedRepository = Substitute.For<IGenericRepository<BlockedIpAddress>>();
    private readonly List<BlockedIpAddress> blockedRows;
    private readonly IFirewallRuleService firewallRules = Substitute.For<IFirewallRuleService>();
    private readonly FirewallApiService service;
    private List<string>? whitelistedAddresses;
    private List<string>? blockedAddresses;

    public FirewallApiServiceTests()
    {
        MappingConfiguration.RegisterMappings(TypeAdapterConfig.GlobalSettings);
        rows = repository.HasRows();
        blockedRows = blockedRepository.HasRows();
        _ = firewallRules.GetConnectedRdpAddresses().Returns(_ => []);
        firewallRules.SetRDPWhitelist(Arg.Do<List<string>>(addresses => whitelistedAddresses = addresses));
        firewallRules.SetServerBlocklist(Arg.Do<List<string>>(addresses => blockedAddresses = addresses));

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

    #region AddToRDPWhitelistAsync
    [Fact]
    public async Task AddToRDPWhitelistAsync_InvalidAddress_Throws400AndChangesNothing()
    {
        ApiException exception = await Assert.ThrowsAsync<ApiException>(() => service.AddToRDPWhitelistAsync(1, "1.2.3.04", "5.6.7.8"));

        Assert.Equal(StatusCodes.Status400BadRequest, exception.StatusCode);
        Assert.Empty(rows);
        Assert.Null(whitelistedAddresses);
    }

    // The rules get all the addresses in the table, so the row comes first
    [Fact]
    public async Task AddToRDPWhitelistAsync_ValidAddress_SavesItsExpiryThenSetsTheRulesFromTheTable()
    {
        AddRows(("5.6.7.8", now.AddMinutes(30)));

        await service.AddToRDPWhitelistAsync(1, "1.2.3.4", "5.6.7.8");

        PermittedIpAddress row = Assert.Single(rows, row => row.IpAddress == "1.2.3.4");
        Assert.Equal((1, now.UtcDateTime.AddMinutes(60)), (row.AccountId, row.ExpiresOnUtc));
        Assert.Equal(["1.2.3.4", "5.6.7.8"], whitelistedAddresses!.Order(StringComparer.Ordinal));
    }
    #endregion

    // Neither the time it has left nor an open connection keeps it, unlike at the expiry
    [Fact]
    public async Task RemoveFromRDPWhitelistAsync_ConnectedAddressWithTimeLeft_LeavesTheRulesAndTheTable()
    {
        AddRows(("1.1.1.1", now.AddMinutes(30)), ("2.2.2.2", now.AddMinutes(30)));
        _ = firewallRules.GetConnectedRdpAddresses().Returns(_ => ["1.1.1.1"]);

        await service.RemoveFromRDPWhitelistAsync("1.1.1.1");

        Assert.Equal("2.2.2.2", Assert.Single(rows).IpAddress);
        Assert.Equal(["2.2.2.2"], whitelistedAddresses);
    }

    #region RemoveExpiredFromRDPWhitelistAsync
    [Fact]
    public async Task RemoveExpiredFromRDPWhitelistAsync_ExpiredAddress_LeavesTheRulesAndTheTable()
    {
        AddRows(("1.1.1.1", now.AddMinutes(-1)), ("2.2.2.2", now.AddMinutes(30)));

        await service.RemoveExpiredFromRDPWhitelistAsync();

        Assert.Equal("2.2.2.2", Assert.Single(rows).IpAddress);
        Assert.Equal(["2.2.2.2"], whitelistedAddresses);
    }

    // Closing the firewall on an open session ends it shortly after
    [Fact]
    public async Task RemoveExpiredFromRDPWhitelistAsync_ExpiredAddressWithAnOpenConnection_StaysUntilTheConnectionEnds()
    {
        AddRows(("1.1.1.1", now.AddMinutes(-1)), ("2.2.2.2", now.AddMinutes(-1)));
        _ = firewallRules.GetConnectedRdpAddresses().Returns(_ => ["1.1.1.1"]);

        await service.RemoveExpiredFromRDPWhitelistAsync();

        Assert.Equal("1.1.1.1", Assert.Single(rows).IpAddress);
        Assert.Equal(["1.1.1.1"], whitelistedAddresses);
    }

    [Fact]
    public async Task RemoveExpiredFromRDPWhitelistAsync_NothingExpired_LeavesTheFirewallAlone()
    {
        AddRows(("1.1.1.1", now.AddMinutes(1)));

        await service.RemoveExpiredFromRDPWhitelistAsync();

        _ = Assert.Single(rows);
        Assert.Null(whitelistedAddresses);
    }

    // The rules change first, so the rows stay for the next run to try again
    [Fact]
    public async Task RemoveExpiredFromRDPWhitelistAsync_FirewallChangeFails_KeepsTheRowsForTheNextRun()
    {
        AddRows(("1.1.1.1", now.AddMinutes(-1)));
        firewallRules.When(rules => rules.SetRDPWhitelist(Arg.Any<List<string>>())).Throw(firewallError);

        _ = await Assert.ThrowsAsync<UnauthorizedAccessException>(service.RemoveExpiredFromRDPWhitelistAsync);

        _ = Assert.Single(rows);
    }
    #endregion

    #region ServerBlocklist
    [Theory]
    [InlineData("1.2.3.04")]
    [InlineData(" 5.6.7.8 ")]
    public async Task AddToServerBlocklistAsync_InvalidOrTheCallersOwn_Throws400AndChangesNothing(string ipAddress)
    {
        ApiException exception = await Assert.ThrowsAsync<ApiException>(() => service.AddToServerBlocklistAsync(1, ipAddress, "5.6.7.8"));

        Assert.Equal(StatusCodes.Status400BadRequest, exception.StatusCode);
        Assert.Empty(blockedRows);
        Assert.Null(blockedAddresses);
    }

    // The rule gets all the addresses in the table, so the row comes first
    [Fact]
    public async Task AddToServerBlocklistAsync_ValidAddress_SavesItThenSetsTheRuleFromTheTable()
    {
        Block("1.1.1.1");

        await service.AddToServerBlocklistAsync(1, "2.2.2.2", "5.6.7.8");

        Assert.Equal(["1.1.1.1", "2.2.2.2"], blockedAddresses!.Order(StringComparer.Ordinal));
        Assert.Equal(["1.1.1.1", "2.2.2.2"], blockedRows.Select(row => row.IpAddress));
    }

    [Fact]
    public async Task RemoveFromServerBlocklistAsync_BlockedAddress_LeavesTheRuleAndTheTable()
    {
        Block("1.1.1.1", "2.2.2.2");

        await service.RemoveFromServerBlocklistAsync("1.1.1.1");

        Assert.Equal(["2.2.2.2"], blockedAddresses);
        Assert.Equal("2.2.2.2", Assert.Single(blockedRows).IpAddress);
    }

    // Without its row the page wouldn't show it, so nobody could try again
    [Fact]
    public async Task RemoveFromServerBlocklistAsync_FirewallChangeFails_KeepsTheRow()
    {
        Block("1.1.1.1");
        firewallRules.When(rules => rules.SetServerBlocklist(Arg.Any<List<string>>())).Throw(firewallError);

        _ = await Assert.ThrowsAsync<UnauthorizedAccessException>(() => service.RemoveFromServerBlocklistAsync("1.1.1.1"));

        _ = Assert.Single(blockedRows);
    }

    private void Block(params string[] ipAddresses)
    {
        blockedRows.AddRange(ipAddresses.Select(ipAddress => new BlockedIpAddress { IpAddress = ipAddress }));
    }
    #endregion

    // A whitelisting writes the table and then the rules, which get the whole address list; an expiry run in between
    // could undo half of it. The lock is static, because the service is scoped
    [Fact]
    public async Task RemoveExpiredFromRDPWhitelistAsync_DuringAWhitelisting_WaitsForItToFinish()
    {
        using ManualResetEventSlim rulesBeingChanged = new();
        using ManualResetEventSlim releaseTheRules = new();
        firewallRules.When(rules => rules.SetRDPWhitelist(Arg.Any<List<string>>())).Do(call =>
        {
            rulesBeingChanged.Set();
            _ = releaseTheRules.Wait(TimeSpan.FromSeconds(10), TestContext.Current.CancellationToken);
        });
        Task whitelisting = Task.Run(() => service.AddToRDPWhitelistAsync(1, "1.2.3.4", "5.6.7.8"), TestContext.Current.CancellationToken);
        Assert.True(rulesBeingChanged.Wait(TimeSpan.FromSeconds(5), TestContext.Current.CancellationToken));
        int callsBefore = repository.ReceivedCalls().Count();

        Task expiry = Task.Run(service.RemoveExpiredFromRDPWhitelistAsync, TestContext.Current.CancellationToken);
        await Task.Delay(200, TestContext.Current.CancellationToken);

        Assert.False(expiry.IsCompleted);
        Assert.Equal(callsBefore, repository.ReceivedCalls().Count());

        releaseTheRules.Set();
        await whitelisting;
        await expiry;
        Assert.True(repository.ReceivedCalls().Count() > callsBefore);
    }

    private void AddRows(params (string IpAddress, DateTimeOffset ExpiresOn)[] entries)
    {
        foreach ((string ipAddress, DateTimeOffset expiresOn) in entries)
        {
            rows.Add(new PermittedIpAddress { PermittedIpAddressId = rows.Count + 1, AccountId = 1, IpAddress = ipAddress, ExpiresOnUtc = expiresOn.UtcDateTime });
        }
    }
}
