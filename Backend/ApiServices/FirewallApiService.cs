using Backend.Communication.Internal;
using Backend.Interface.SystemServices;
using Backend.Tools;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Constants;
using DatabaseORM.Interface.Service;

namespace Backend.ApiServices;

public class FirewallApiService(
    IPermittedIpAddressService permittedIpAddressService,
    IBlockedIpAddressService blockedIpAddressService,
    IFirewallRuleService firewallRuleService,
    ILogger<FirewallApiService> logger,
    IConfiguration configuration,
    TimeProvider timeProvider)
{
    // Changes and expiry runs go one at a time, so none undoes another halfway
    private static readonly SemaphoreSlim firewallChangeLock = new(1, 1);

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

        await firewallChangeLock.WaitAsync();
        try
        {
            // Database first: an entry without a rule expires, a rule without an entry would never be removed
            DateTime expiresOnUtc = timeProvider.GetUtcNow().UtcDateTime.AddMinutes(expirationMinutes);
            await permittedIpAddressService.AddAsync(accountId, ipAddress, expiresOnUtc);

            return firewallRuleService.ChangeWhitelistRules(firewallRule => FirewallTools.AddIpAddress(logger, firewallRule, ipAddress));
        }
        finally
        {
            _ = firewallChangeLock.Release();
        }
    }

    public async Task<bool> RemoveRDPRule(string ipAddress)
    {
        await firewallChangeLock.WaitAsync();
        try
        {
            return await RemoveAddressesAsync([ipAddress]);
        }
        finally
        {
            _ = firewallChangeLock.Release();
        }
    }

    public async Task<bool> RemoveExpiredRDPRules()
    {
        await firewallChangeLock.WaitAsync();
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
            _ = firewallChangeLock.Release();
        }
    }

    public Task<List<BlockedIpAddressResource>> GetBlocklist()
    {
        return blockedIpAddressService.GetIPAddressesAsync();
    }

    public async Task<bool> BlockAddress(int accountId, string ipAddress, string? callerAddress, int? rejectedAccountId = null)
    {
        if (!StringTools.ValidateIPv4(ipAddress))
        {
            throw new ApiException(StatusCodes.Status400BadRequest, $"'{ipAddress}' is not an IPv4 address. Only IPv4 addresses can be blocked.");
        }

        if (ipAddress == callerAddress)
        {
            throw new ApiException(StatusCodes.Status400BadRequest, "This is your own address. Blocking it would lock you out.");
        }

        await firewallChangeLock.WaitAsync();
        try
        {
            // Database first, as the rule is made from the table
            await blockedIpAddressService.AddAsync(accountId, ipAddress, rejectedAccountId);
            return firewallRuleService.SetBlockedAddresses(await GetBlockedAddressesAsync());
        }
        finally
        {
            _ = firewallChangeLock.Release();
        }
    }

    public async Task<bool> UnblockAddress(string ipAddress)
    {
        await firewallChangeLock.WaitAsync();
        try
        {
            List<string> ipAddresses = await GetBlockedAddressesAsync();
            _ = ipAddresses.Remove(ipAddress);

            // The rule changes first, so a failed change leaves the entry to try again
            if (!firewallRuleService.SetBlockedAddresses(ipAddresses))
            {
                return false;
            }

            await blockedIpAddressService.RemoveAsync(ipAddress);
            return true;
        }
        finally
        {
            _ = firewallChangeLock.Release();
        }
    }

    private async Task<List<string>> GetBlockedAddressesAsync()
    {
        List<BlockedIpAddressResource> entries = await blockedIpAddressService.GetIPAddressesAsync();
        return entries.Select(entry => entry.IpAddress).ToList();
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
