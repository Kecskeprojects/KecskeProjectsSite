using DatabaseORM.Communication.Resource;
using DatabaseORM.Interface.Service;
using FirewallCompanion.Constants;
using FirewallCompanion.Interface.SystemServices;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace FirewallCompanion.BackgroundServices;

// Makes the firewall rules match the tables, at startup and then at every interval
public class FirewallRuleUpdater(
    IServiceScopeFactory scopeFactory,
    IFirewallRuleService firewallRuleService,
    ILogger<FirewallRuleUpdater> logger,
    TimeProvider timeProvider
    ) : BackgroundService
{
    // What was read last counts while SQL Server doesn't answer. Until its first answer nobody is let in over RDP
    private List<PermittedIpAddressResource> permittedAddresses = [];
    private List<BlockedIpAddressResource>? blockedAddresses;

    private bool hasFailed;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        logger.LogInformation("The firewall companion has started.");

        using PeriodicTimer timer = new(FirewallConstants.UpdateInterval, timeProvider);
        do
        {
            await UpdateRulesAsync();
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    // Catches every error, because an exception leaving ExecuteAsync would stop the program
    private async Task UpdateRulesAsync()
    {
        try
        {
            try
            {
                await ReadTablesAsync();
            }
            finally
            {
                SetRules();
            }

            if (hasFailed)
            {
                logger.LogInformation("The firewall rules match the database again.");
            }

            hasFailed = false;
        }
        catch (Exception ex)
        {
            // Once, not every few seconds until it works again
            if (!hasFailed)
            {
                logger.LogError(ex, "The firewall rules couldn't be updated. It is tried again every few seconds, and the next entry is written once it works.");
            }

            hasFailed = true;
        }
    }

    private async Task ReadTablesAsync()
    {
        await using AsyncServiceScope scope = scopeFactory.CreateAsyncScope();
        IPermittedIpAddressService permittedIpAddressService = scope.ServiceProvider.GetRequiredService<IPermittedIpAddressService>();
        IBlockedIpAddressService blockedIpAddressService = scope.ServiceProvider.GetRequiredService<IBlockedIpAddressService>();

        permittedAddresses = await permittedIpAddressService.GetIPAddressesAsync();
        blockedAddresses = await blockedIpAddressService.GetIPAddressesAsync();

        DateTime nowUtc = timeProvider.GetUtcNow().UtcDateTime;
        List<string> expiredAddresses = permittedAddresses.Where(entry => entry.ExpiresOnUtc <= nowUtc).Select(entry => entry.IpAddress).ToList();
        if (expiredAddresses.Count > 0)
        {
            await permittedIpAddressService.RemoveIPAddressesAsync(expiredAddresses);
        }
    }

    private void SetRules()
    {
        DateTime nowUtc = timeProvider.GetUtcNow().UtcDateTime;
        firewallRuleService.SetRDPWhitelist(permittedAddresses.Where(entry => entry.ExpiresOnUtc > nowUtc).Select(entry => entry.IpAddress).ToList());

        if (blockedAddresses is not null)
        {
            firewallRuleService.SetServerBlocklist(blockedAddresses.Select(entry => entry.IpAddress).ToList());
        }
    }
}
