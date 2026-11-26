using Backend.Communication.Internal;
using Backend.Tools;
using DatabaseORM.Constants;
using DatabaseORM.Service;
using System.Runtime.Versioning;

namespace Backend.ApiServices;

[SupportedOSPlatform("windows")]
public class FirewallApiService(
    PermittedIpAddressService permittedIpAddressService,
    ILogger<FirewallApiService> logger,
    IConfiguration configuration,
    TimeProvider timeProvider)
{
    // Whitelisting and the expiry run each change the database and then the firewall rules, where a change rewrites the
    // whole address list. Run one at a time, so neither can undo the other halfway. Static, because the service is
    // scoped; it covers one process, which is how the app runs

    private static readonly SemaphoreSlim WhitelistChangeLock = new(1, 1);

    /// <exception cref="ApiException">400 if the address isn't an IPv4 address in the form Windows Firewall accepts</exception>
    public async Task<bool> AddRDPRule(int accountId, string ipAddress)
    {
        if (!StringTools.ValidateIPv4(ipAddress))
        {
            throw new ApiException(StatusCodes.Status400BadRequest, $"'{ipAddress}' is not an IPv4 address. Only IPv4 addresses can be whitelisted.");
        }

        int expirationMinutes = configuration.GetValue<int>(ConfigurationKeys.RDPAccessExpirationMinutesKey);

        await WhitelistChangeLock.WaitAsync();
        try
        {
            // The database entry comes first: one without a firewall entry does no harm and expires, but a firewall entry
            // without a database entry would never be removed
            DateTime expiresOnUtc = timeProvider.GetUtcNow().UtcDateTime.AddMinutes(expirationMinutes);
            await permittedIpAddressService.AddAsync(accountId, ipAddress, expiresOnUtc);

            return FirewallTools.ProcessFirewallRuleChange(
                logger,
                configuration,
                (firewallRule) => FirewallTools.AddIpAddress(logger, firewallRule, ipAddress));
        }
        finally
        {
            _ = WhitelistChangeLock.Release();
        }
    }

    public async Task<bool> RemoveExpiredRDPRules()
    {
        await WhitelistChangeLock.WaitAsync();
        try
        {
            DateTime nowUtc = timeProvider.GetUtcNow().UtcDateTime;
            List<string> expiredIPs = await permittedIpAddressService.GetExpiredIPAddressesAsync(nowUtc);

            // An expired address with an open RDP connection stays whitelisted until the connection ends
            HashSet<string> currentlyConnected = FirewallTools.GetConnectedRdpAddresses();
            _ = expiredIPs.RemoveAll(currentlyConnected.Contains);

            if (CollectionTools.IsNullOrEmpty(expiredIPs))
            {
                return true;
            }

            // The rules change first, so a failed change leaves the database entries for the next run
            bool modificationResult =
                FirewallTools.ProcessFirewallRuleChange(
                    logger,
                    configuration,
                    (firewallRule) => FirewallTools.RemoveExpiredIpAddresses(logger, firewallRule, expiredIPs));

            if (!modificationResult)
            {
                logger.LogError("Failed to remove expired IP addresses from the firewall rules.");
                return false;
            }

            await permittedIpAddressService.RemoveExpiredIPAddressesAsync(expiredIPs, nowUtc);
            return true;
        }
        finally
        {
            _ = WhitelistChangeLock.Release();
        }
    }
}
