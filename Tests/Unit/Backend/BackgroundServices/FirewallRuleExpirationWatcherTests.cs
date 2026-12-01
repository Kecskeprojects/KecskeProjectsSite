using Backend.ApiServices;
using Backend.BackgroundServices;
using Backend.Interface.SystemServices;
using DatabaseORM.Constants;
using DatabaseORM.Interface.Repository;
using DatabaseORM.Interface.Service;
using DatabaseORM.Model;
using DatabaseORM.Service;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Time.Testing;
using NetFwTypeLib;
using NSubstitute;
using Tests.Mocks.Database;
using Tests.Mocks.Firewall;

namespace Tests.Unit.Backend.BackgroundServices;

// The watcher as the app runs it, from StartAsync to StopAsync, with the real FirewallApiService from a scope of its own.
// The clock is a FakeTimeProvider, whose timers fire when the test moves it. Each run asks once for the open RDP
// connections, so that call counts the runs
public sealed class FirewallRuleExpirationWatcherTests : IAsyncDisposable
{
    private readonly FakeTimeProvider clock = new(new DateTimeOffset(2026, 11, 27, 12, 0, 0, TimeSpan.Zero));
    private readonly IGenericRepository<PermittedIpAddress> repository = Substitute.For<IGenericRepository<PermittedIpAddress>>();
    private readonly List<PermittedIpAddress> rows;
    private readonly IFirewallRuleService firewallRules = Substitute.For<IFirewallRuleService>();
    private readonly IRdpConnectionService rdpConnections = Substitute.For<IRdpConnectionService>();
    private readonly INetFwRule rule = FirewallFakes.RuleWith("127.0.0.1");
    private ServiceProvider? services;
    private FirewallRuleExpirationWatcher? watcher;
    private int runs;

    public FirewallRuleExpirationWatcherTests()
    {
        rows = repository.HasRows();
        firewallRules.ChangesRules(rule);
        _ = rdpConnections.GetConnectedAddresses().Returns(call =>
        {
            _ = Interlocked.Increment(ref runs);
            return [];
        });
    }

    public async ValueTask DisposeAsync()
    {
        if (watcher is not null)
        {
            await watcher.StopAsync(CancellationToken.None);
            watcher.Dispose();
        }

        if (services is not null)
        {
            await services.DisposeAsync();
        }
    }

    [Fact]
    public async Task StartAsync_InProduction_RunsAtOnceThenEveryFiveMinutes()
    {
        await StartWatcherAsync(EnvironmentConstants.Production);
        await WaitForRunsAsync(1);

        clock.Advance(TimeSpan.FromMinutes(5) - TimeSpan.FromSeconds(1));
        await Task.Delay(200, TestContext.Current.CancellationToken);
        Assert.Equal(1, Volatile.Read(ref runs));

        clock.Advance(TimeSpan.FromSeconds(1));
        await WaitForRunsAsync(2);

        clock.Advance(TimeSpan.FromMinutes(5));
        await WaitForRunsAsync(3);
    }

    [Fact]
    public async Task StartAsync_InDevelopment_RunsEveryMinute()
    {
        await StartWatcherAsync(EnvironmentConstants.Development);
        await WaitForRunsAsync(1);

        clock.Advance(TimeSpan.FromMinutes(1));
        await WaitForRunsAsync(2);
    }

    // An exception leaving ExecuteAsync would stop the whole application, so a failed run is logged and the next one runs
    [Fact]
    public async Task RunThatFails_DoesNotStopTheWatcher()
    {
        _ = rdpConnections.GetConnectedAddresses().Returns(
            call =>
            {
                _ = Interlocked.Increment(ref runs);
                throw new InvalidOperationException("The connection table can't be read.");
            },
            call =>
            {
                _ = Interlocked.Increment(ref runs);
                return [];
            });
        await StartWatcherAsync(EnvironmentConstants.Production);
        await WaitForRunsAsync(1);

        clock.Advance(TimeSpan.FromMinutes(5));

        await WaitForRunsAsync(2);
    }

    // The clock that fires the timer is the one the expiry is compared with
    [Fact]
    public async Task AddressExpiringBeforeTheNextRun_IsRemovedByIt()
    {
        rows.Add(new PermittedIpAddress { PermittedIpAddressId = 1, AccountId = 1, IpAddress = "1.2.3.4", ExpiresOnUtc = clock.GetUtcNow().UtcDateTime.AddMinutes(3) });
        rule.RemoteAddresses = "1.2.3.4";
        await StartWatcherAsync(EnvironmentConstants.Production);
        await WaitForRunsAsync(1);
        _ = Assert.Single(rows);

        clock.Advance(TimeSpan.FromMinutes(5));
        await WaitForRunsAsync(2);

        await WaitUntilAsync(() => rows.Count == 0, "the expired row to be removed");
        Assert.Equal("127.0.0.1", rule.RemoteAddresses);
    }

    private async Task StartWatcherAsync(string environment)
    {
        IConfiguration configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { [ConfigurationKeys.Environment] = environment })
            .Build();

        ServiceCollection collection = new();
        _ = collection.AddLogging();
        _ = collection.AddSingleton(configuration);
        _ = collection.AddSingleton<TimeProvider>(clock);
        _ = collection.AddSingleton(repository);
        _ = collection.AddScoped<IPermittedIpAddressService, PermittedIpAddressService>();
        _ = collection.AddSingleton(firewallRules);
        _ = collection.AddSingleton(rdpConnections);
        _ = collection.AddScoped<FirewallApiService>();
        services = collection.BuildServiceProvider(new ServiceProviderOptions { ValidateScopes = true });

        watcher = new FirewallRuleExpirationWatcher(
            services.GetRequiredService<IServiceScopeFactory>(),
            NullLogger<FirewallRuleExpirationWatcher>.Instance,
            configuration,
            clock);
        await watcher.StartAsync(TestContext.Current.CancellationToken);
    }

    private Task WaitForRunsAsync(int expected)
    {
        return WaitUntilAsync(() => Volatile.Read(ref runs) >= expected, $"run {expected}");
    }

    // A run finishes on another thread after the timer fires
    private static async Task WaitUntilAsync(Func<bool> condition, string what)
    {
        for (int attempt = 0; attempt < 250 && !condition(); attempt++)
        {
            await Task.Delay(20, TestContext.Current.CancellationToken);
        }

        Assert.True(condition(), $"Waited 5 seconds for {what}.");
    }
}
