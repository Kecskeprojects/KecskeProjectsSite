using Backend.Communication.Internal;
using Backend.Interface.SystemServices;
using Backend.Tools;
using DatabaseORM.Constants;
using DatabaseORM.Interface.Service;

namespace Backend.ApiServices;

public class FirewallApiService(
    IPermittedIpAddressService permittedIpAddressService,
    IFirewallRuleService firewallRuleService,
    IRdpConnectionService rdpConnectionService,
    ILogger<FirewallApiService> logger,
    IConfiguration configuration,
    TimeProvider timeProvider)
{
    // Whitelisting and expiry runs go one at a time, so neither undoes the other's change halfway

    private static readonly SemaphoreSlim whitelistChangeLock = new(1, 1);

    /// <exception cref="ApiException">400 for an address Windows Firewall doesn't accept</exception>
    public async Task<bool> AddRDPRule(int accountId, string ipAddress)
    {
        if (!StringTools.ValidateIPv4(ipAddress))
        {
            throw new ApiException(StatusCodes.Status400BadRequest, $"'{ipAddress}' is not an IPv4 address. Only IPv4 addresses can be whitelisted.");
        }

        int expirationMinutes = configuration.GetValue<int>(ConfigurationKeys.RDPAccessExpirationMinutesKey);

        await whitelistChangeLock.WaitAsync();
        try
        {
            // Database first: an entry without a rule expires, a rule without an entry would never be removed
            DateTime expiresOnUtc = timeProvider.GetUtcNow().UtcDateTime.AddMinutes(expirationMinutes);
            await permittedIpAddressService.AddAsync(accountId, ipAddress, expiresOnUtc);

            return firewallRuleService.ChangeWhitelistRules(firewallRule => FirewallTools.AddIpAddress(logger, firewallRule, ipAddress));
        }
        finally
        {
            _ = whitelistChangeLock.Release();
        }
    }

    public async Task<bool> RemoveExpiredRDPRules()
    {
        await whitelistChangeLock.WaitAsync();
        try
        {
            DateTime nowUtc = timeProvider.GetUtcNow().UtcDateTime;
            List<string> expiredIPs = await permittedIpAddressService.GetExpiredIPAddressesAsync(nowUtc);

            // An expired address with an open RDP connection stays whitelisted until the connection ends
            HashSet<string> currentlyConnected = rdpConnectionService.GetConnectedAddresses();
            _ = expiredIPs.RemoveAll(currentlyConnected.Contains);

            if (CollectionTools.IsNullOrEmpty(expiredIPs))
            {
                return true;
            }

            // The rules change first, so a failed change leaves the database entries for the next run
            bool modificationResult =
                firewallRuleService.ChangeWhitelistRules(firewallRule => FirewallTools.RemoveExpiredIpAddresses(logger, firewallRule, expiredIPs));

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
            _ = whitelistChangeLock.Release();
        }
    }
}
