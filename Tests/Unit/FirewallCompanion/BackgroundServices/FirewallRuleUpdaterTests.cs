using DatabaseORM.Communication.Resource;
using DatabaseORM.Interface.Service;
using FirewallCompanion.BackgroundServices;
using FirewallCompanion.Interface.SystemServices;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Time.Testing;
using NSubstitute;
using System.Collections.Concurrent;

namespace Tests.Unit.FirewallCompanion.BackgroundServices;

// The updater as the program runs it, over substitutes of the two tables and the firewall. Everything it sets and logs goes
// into one list in its order, so an entry too many shows up too. The clock's timers fire when the test moves it
public sealed class FirewallRuleUpdaterTests : IAsyncDisposable
{
    private const string LogInformation = "log Information";
    private const string LogError = "log Error";

    private readonly DateTime startUtc = new(2026, 12, 26, 12, 0, 0, DateTimeKind.Utc);
    private readonly FakeTimeProvider clock;
    private readonly IPermittedIpAddressService permittedIpAddressService = Substitute.For<IPermittedIpAddressService>();
    private readonly IBlockedIpAddressService blockedIpAddressService = Substitute.For<IBlockedIpAddressService>();
    private readonly ConcurrentQueue<string> events = new();
    private readonly ServiceProvider services;
    private readonly FirewallRuleUpdater updater;

    // Null while SQL Server doesn't answer
    private volatile List<PermittedIpAddressResource>? permittedAddresses;

    public FirewallRuleUpdaterTests()
    {
        clock = new FakeTimeProvider(startUtc);
        _ = permittedIpAddressService.GetIPAddressesAsync().Returns(_ => permittedAddresses ?? throw new InvalidOperationException("SQL Server doesn't answer."));
        _ = blockedIpAddressService.GetIPAddressesAsync().Returns([new BlockedIpAddressResource { IpAddress = "9.9.9.9" }]);

        IFirewallRuleService firewallRuleService = Substitute.For<IFirewallRuleService>();
        firewallRuleService.SetRDPWhitelist(Arg.Do<List<string>>(addresses => events.Enqueue($"whitelist {string.Join(',', addresses)}")));
        firewallRuleService.SetServerBlocklist(Arg.Do<List<string>>(addresses => events.Enqueue($"blocklist {string.Join(',', addresses)}")));

        ILogger<FirewallRuleUpdater> logger = Substitute.For<ILogger<FirewallRuleUpdater>>();
        logger.WhenForAnyArgs(l => l.Log<Arg.AnyType>(default, default, default!, default, default!))
            .Do(call => events.Enqueue($"log {call.ArgAt<LogLevel>(0)}"));

        services = new ServiceCollection().AddScoped(_ => permittedIpAddressService).AddScoped(_ => blockedIpAddressService).BuildServiceProvider();
        updater = new FirewallRuleUpdater(services.GetRequiredService<IServiceScopeFactory>(), firewallRuleService, logger, clock);
    }

    public async ValueTask DisposeAsync()
    {
        await updater.StopAsync(CancellationToken.None);
        updater.Dispose();
        await services.DisposeAsync();
    }

    [Fact]
    public async Task StartAsync_ChangingTables_SetsTheRulesEveryFiveSecondsAndRemovesWhatExpired()
    {
        permittedAddresses = [Permitted("1.1.1.1", startUtc.AddMinutes(1)), Permitted("2.2.2.2", startUtc)];

        await updater.StartAsync(TestContext.Current.CancellationToken);
        Assert.Equal([LogInformation, "whitelist 1.1.1.1", "blocklist 9.9.9.9"], await NextEventsAsync(3));

        permittedAddresses = [Permitted("1.1.1.1", startUtc.AddMinutes(1)), Permitted("3.3.3.3", startUtc.AddMinutes(1))];
        clock.Advance(TimeSpan.FromSeconds(5));
        Assert.Equal(["whitelist 1.1.1.1,3.3.3.3", "blocklist 9.9.9.9"], await NextEventsAsync(2));

        await permittedIpAddressService.Received(1).RemoveIPAddressesAsync(Arg.Any<List<string>>());
        await permittedIpAddressService.Received(1).RemoveIPAddressesAsync(Arg.Is<List<string>>(addresses => addresses.Single() == "2.2.2.2"));
    }

    [Fact]
    public async Task SqlServerThatStops_AddressesStillExpireAndTheFailureIsLoggedOnce()
    {
        permittedAddresses = [Permitted("1.1.1.1", startUtc.AddSeconds(8))];
        await updater.StartAsync(TestContext.Current.CancellationToken);
        _ = await NextEventsAsync(3);

        permittedAddresses = null;
        clock.Advance(TimeSpan.FromSeconds(5));
        Assert.Equal(["whitelist 1.1.1.1", "blocklist 9.9.9.9", LogError], await NextEventsAsync(3));

        clock.Advance(TimeSpan.FromSeconds(5));
        Assert.Equal(["whitelist ", "blocklist 9.9.9.9"], await NextEventsAsync(2));

        permittedAddresses = [Permitted("3.3.3.3", startUtc.AddMinutes(1))];
        clock.Advance(TimeSpan.FromSeconds(5));
        Assert.Equal(["whitelist 3.3.3.3", "blocklist 9.9.9.9", LogInformation], await NextEventsAsync(3));
    }

    // Nobody is let in over RDP until the table can be read, and a blocklist from before the start stays as it is
    [Fact]
    public async Task StartAsync_WithoutSqlServer_EmptiesOnlyTheWhitelist()
    {
        await updater.StartAsync(TestContext.Current.CancellationToken);
        Assert.Equal([LogInformation, "whitelist ", LogError], await NextEventsAsync(3));

        permittedAddresses = [Permitted("1.1.1.1", startUtc.AddMinutes(1))];
        clock.Advance(TimeSpan.FromSeconds(5));
        Assert.Equal(["whitelist 1.1.1.1", "blocklist 9.9.9.9", LogInformation], await NextEventsAsync(3));
    }

    private static PermittedIpAddressResource Permitted(string ipAddress, DateTime expiresOnUtc)
    {
        return new PermittedIpAddressResource { IpAddress = ipAddress, ExpiresOnUtc = expiresOnUtc };
    }

    // A run goes on another thread after the timer fires
    private async Task<List<string>> NextEventsAsync(int count)
    {
        for (int attempt = 0; attempt < 250 && events.Count < count; attempt++)
        {
            await Task.Delay(20, TestContext.Current.CancellationToken);
        }

        List<string> nextEvents = events.ToList();
        events.Clear();
        return nextEvents;
    }
}
