using Backend.ApiServices;
using Backend.Constants;
using DatabaseORM.Tools.Extensions;

namespace Backend.BackgroundServices;

// Removes expired IP addresses from the RDP whitelist, at startup and then at every interval
public class FirewallRuleExpirationWatcher(
    IServiceScopeFactory scopeFactory,
    ILogger<FirewallRuleExpirationWatcher> logger,
    IConfiguration configuration,
    TimeProvider timeProvider
    ) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        TimeSpan interval = configuration.IsProduction()
            ? FirewallConstants.ExpirationCheckInterval
            : FirewallConstants.DevelopmentExpirationCheckInterval;
        logger.LogInformation($"Firewall rule expiration watcher is starting, checking every {interval.TotalMinutes} minute(s).");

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
            await using AsyncServiceScope scope = scopeFactory.CreateAsyncScope();
            FirewallApiService firewallService = scope.ServiceProvider.GetRequiredService<FirewallApiService>();
            await firewallService.RemoveExpiredFromRDPWhitelistAsync();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "An error occurred while checking for expired firewall rules.");
        }
    }
}
