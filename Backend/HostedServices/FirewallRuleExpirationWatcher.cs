using Backend.ApiServices;
using DatabaseORM.Tools.Extensions;
using System.Runtime.Versioning;

namespace Backend.HostedServices;

// Removes expired IP addresses from the RDP whitelist: once at startup, then every 5 minutes (every minute in development)
[SupportedOSPlatform("windows")]
public class FirewallRuleExpirationWatcher(
    IServiceScopeFactory scopeFactory,
    ILogger<FirewallRuleExpirationWatcher> logger,
    IConfiguration configuration,
    TimeProvider timeProvider
    ) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        TimeSpan interval = TimeSpan.FromMinutes(configuration.IsProduction() ? 5 : 1);
        logger.LogInformation($"Firewall rule expiration watcher is starting, checking every {interval.TotalMinutes} minute(s).");

        // A PeriodicTimer never overlaps runs: a tick that comes during a run is handled when the run ends
        using PeriodicTimer timer = new(interval, timeProvider);
        try
        {
            do
            {
                await RemoveExpiredAddressesAsync();
            }
            while (await timer.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            logger.LogInformation("Firewall rule expiration watcher is stopping.");
        }
    }

    // Catches every error, because an exception leaving ExecuteAsync would stop the whole application
    private async Task RemoveExpiredAddressesAsync()
    {
        logger.LogInformation("Checking for expired firewall rule entries.");

        try
        {
            // The scope disposes the DbContext it created, which has an async Dispose
            await using AsyncServiceScope scope = scopeFactory.CreateAsyncScope();
            FirewallApiService firewallService = scope.ServiceProvider.GetRequiredService<FirewallApiService>();
            _ = await firewallService.RemoveExpiredRDPRules();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "An error occurred while checking for expired firewall rules.");
        }
    }
}
