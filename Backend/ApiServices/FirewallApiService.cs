using Backend.Communication.Internal;
using Backend.Communication.Outgoing;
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

    public async Task<RDPWhitelistData> GetRDPWhitelistAsync(string callerAddress)
    {
        return new RDPWhitelistData
        {
            OwnAddress = callerAddress,
            Addresses = await permittedIpAddressService.GetIPAddressesAsync()
        };
    }

    // Without an address it is the caller's own
    public async Task AddToRDPWhitelistAsync(int accountId, string? ipAddress, string callerAddress)
    {
        ipAddress = ipAddress?.Trim() ?? callerAddress;
        if (!StringTools.ValidateIPv4(ipAddress))
        {
            throw new ApiException(StatusCodes.Status400BadRequest, $"'{ipAddress}' is not an IPv4 address. Only IPv4 addresses can be whitelisted.");
        }

        int expirationMinutes = configuration.GetValue<int>(ConfigurationKeys.RDPAccessExpirationMinutesKey);

        await ChangeFirewallAsync(async () =>
        {
            // Database first, as the rules are made from the table
            DateTime expiresOnUtc = timeProvider.GetUtcNow().UtcDateTime.AddMinutes(expirationMinutes);
            await permittedIpAddressService.AddAsync(accountId, ipAddress, expiresOnUtc);
            firewallRuleService.SetRDPWhitelist(await GetPermittedAddressesAsync());
            logger.LogInformation($"Added the following IP address to the whitelist: {ipAddress}");
        });
    }

    public Task RemoveFromRDPWhitelistAsync(string ipAddress)
    {
        return ChangeFirewallAsync(() => RemoveAddressesAsync([ipAddress]));
    }

    public Task RemoveExpiredFromRDPWhitelistAsync()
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

    public Task<List<BlockedIpAddressResource>> GetServerBlocklistAsync()
    {
        return blockedIpAddressService.GetIPAddressesAsync();
    }

    public async Task AddToServerBlocklistAsync(int accountId, string ipAddress, string callerAddress, int? rejectedAccountId = null)
    {
        ipAddress = ipAddress.Trim();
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
            firewallRuleService.SetServerBlocklist(await GetBlockedAddressesAsync());
            logger.LogInformation($"Added the following IP address to the blocklist: {ipAddress}");
        });
    }

    public Task RemoveFromServerBlocklistAsync(string ipAddress)
    {
        return ChangeFirewallAsync(async () =>
        {
            List<string> ipAddresses = await GetBlockedAddressesAsync();
            _ = ipAddresses.Remove(ipAddress);

            // The rule changes first, so a failed change leaves the entry to try again
            firewallRuleService.SetServerBlocklist(ipAddresses);
            await blockedIpAddressService.RemoveAsync(ipAddress);
            logger.LogInformation($"Removed the following IP address from the blocklist: {ipAddress}");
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

    private async Task<List<string>> GetPermittedAddressesAsync()
    {
        List<PermittedIpAddressResource> entries = await permittedIpAddressService.GetIPAddressesAsync();
        return entries.Select(entry => entry.IpAddress).ToList();
    }

    private async Task<List<string>> GetBlockedAddressesAsync()
    {
        List<BlockedIpAddressResource> entries = await blockedIpAddressService.GetIPAddressesAsync();
        return entries.Select(entry => entry.IpAddress).ToList();
    }

    private async Task RemoveAddressesAsync(List<string> ipAddresses)
    {
        List<string> remainingAddresses = await GetPermittedAddressesAsync();
        _ = remainingAddresses.RemoveAll(ipAddresses.Contains);

        // The rules change first, so a failed change leaves the entries to try again
        firewallRuleService.SetRDPWhitelist(remainingAddresses);
        await permittedIpAddressService.RemoveIPAddressesAsync(ipAddresses);
        logger.LogInformation($"Removed the following IP addresses from the whitelist: {string.Join(", ", ipAddresses)}");
    }
}
