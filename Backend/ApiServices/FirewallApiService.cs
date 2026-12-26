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

    public async Task AddRDPRule(int accountId, string ipAddress)
    {
        if (!StringTools.ValidateIPv4(ipAddress))
        {
            throw new ApiException(StatusCodes.Status400BadRequest, $"'{ipAddress}' is not an IPv4 address. Only IPv4 addresses can be whitelisted.");
        }

        int expirationMinutes = configuration.GetValue<int>(ConfigurationKeys.RDPAccessExpirationMinutesKey);

        await ChangeFirewallAsync(async () =>
        {
            // Database first: an entry without a rule expires, a rule without an entry would never be removed
            DateTime expiresOnUtc = timeProvider.GetUtcNow().UtcDateTime.AddMinutes(expirationMinutes);
            await permittedIpAddressService.AddAsync(accountId, ipAddress, expiresOnUtc);
            firewallRuleService.ChangeWhitelistRules(firewallRule => FirewallTools.AddIpAddress(logger, firewallRule, ipAddress));
        });
    }

    public Task RemoveRDPRule(string ipAddress)
    {
        return ChangeFirewallAsync(() => RemoveAddressesAsync([ipAddress]));
    }

    public Task RemoveExpiredRDPRules()
    {
        return ChangeFirewallAsync(async () =>
        {
            DateTime nowUtc = timeProvider.GetUtcNow().UtcDateTime;
            List<string> expiredIPs = await permittedIpAddressService.GetExpiredIPAddressesAsync(nowUtc);

            // An expired address with an open RDP connection stays whitelisted until the connection ends
            HashSet<string> currentlyConnected = firewallRuleService.GetConnectedRdpAddresses();
            _ = expiredIPs.RemoveAll(currentlyConnected.Contains);

            if (expiredIPs.Count == 0)
            {
                return;
            }

            await RemoveAddressesAsync(expiredIPs);
        });
    }

    public Task<List<BlockedIpAddressResource>> GetBlocklist()
    {
        return blockedIpAddressService.GetIPAddressesAsync();
    }

    public async Task BlockAddress(int accountId, string ipAddress, string? callerAddress, int? rejectedAccountId = null)
    {
        if (!StringTools.ValidateIPv4(ipAddress))
        {
            throw new ApiException(StatusCodes.Status400BadRequest, $"'{ipAddress}' is not an IPv4 address. Only IPv4 addresses can be blocked.");
        }

        if (ipAddress == callerAddress)
        {
            throw new ApiException(StatusCodes.Status400BadRequest, "This is your own address. Blocking it would lock you out.");
        }

        await ChangeFirewallAsync(async () =>
        {
            // Database first, as the rule is made from the table
            await blockedIpAddressService.AddAsync(accountId, ipAddress, rejectedAccountId);
            firewallRuleService.SetBlockedAddresses(await GetBlockedAddressesAsync());
        });
    }

    public Task UnblockAddress(string ipAddress)
    {
        return ChangeFirewallAsync(async () =>
        {
            List<string> ipAddresses = await GetBlockedAddressesAsync();
            _ = ipAddresses.Remove(ipAddress);

            // The rule changes first, so a failed change leaves the entry to try again
            firewallRuleService.SetBlockedAddresses(ipAddresses);
            await blockedIpAddressService.RemoveAsync(ipAddress);
        });
    }

    private static async Task ChangeFirewallAsync(Func<Task> change)
    {
        await firewallChangeLock.WaitAsync();
        try
        {
            await change();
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

    private async Task RemoveAddressesAsync(List<string> ipAddresses)
    {
        // The rules change first, so a failed change leaves the database entries for the next run
        firewallRuleService.ChangeWhitelistRules(firewallRule => FirewallTools.RemoveIpAddresses(logger, firewallRule, ipAddresses));
        await permittedIpAddressService.RemoveIPAddressesAsync(ipAddresses);
    }
}
