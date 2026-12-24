using Backend.Communication.Internal;
using Backend.Interface.SystemServices;
using Backend.Tools;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Constants;
using DatabaseORM.Interface.Service;

namespace Backend.ApiServices;

public class FirewallApiService(
    IPermittedIpAddressService permittedIpAddressService,
    IFirewallRuleService firewallRuleService,
    ILogger<FirewallApiService> logger,
    IConfiguration configuration,
    TimeProvider timeProvider)
{
    // Whitelisting and expiry runs go one at a time, so neither undoes the other's change halfway
    private static readonly SemaphoreSlim whitelistChangeLock = new(1, 1);

    public Task<List<PermittedIpAddressResource>> GetWhitelist()
    {
        return permittedIpAddressService.GetIPAddressesAsync();
    }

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

    public async Task<bool> RemoveRDPRule(string ipAddress)
    {
        await whitelistChangeLock.WaitAsync();
        try
        {
            return await RemoveAddressesAsync([ipAddress]);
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
            HashSet<string> currentlyConnected = firewallRuleService.GetConnectedRdpAddresses();
            _ = expiredIPs.RemoveAll(currentlyConnected.Contains);

            if (CollectionTools.IsNullOrEmpty(expiredIPs))
            {
                return true;
            }

            return await RemoveAddressesAsync(expiredIPs);
        }
        finally
        {
            _ = whitelistChangeLock.Release();
        }
    }

    private async Task<bool> RemoveAddressesAsync(List<string> ipAddresses)
    {
        // The rules change first, so a failed change leaves the database entries for the next run
        bool modificationResult =
            firewallRuleService.ChangeWhitelistRules(firewallRule => FirewallTools.RemoveIpAddresses(logger, firewallRule, ipAddresses));

        if (!modificationResult)
        {
            logger.LogError("Failed to remove IP addresses from the firewall rules.");
            return false;
        }

        await permittedIpAddressService.RemoveIPAddressesAsync(ipAddresses);
        return true;
    }
}
