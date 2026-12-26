using Backend.Communication.Internal;
using Backend.Communication.Outgoing;
using Backend.Tools;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Constants;
using DatabaseORM.Interface.Service;

namespace Backend.ApiServices;

// Only changes the two tables: the companion app makes the firewall rules from them
public class FirewallApiService(
    IPermittedIpAddressService permittedIpAddressService,
    IBlockedIpAddressService blockedIpAddressService,
    IConfiguration configuration,
    TimeProvider timeProvider)
{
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
        DateTime expiresOnUtc = timeProvider.GetUtcNow().UtcDateTime.AddMinutes(expirationMinutes);
        await permittedIpAddressService.AddAsync(accountId, ipAddress, expiresOnUtc);
    }

    public Task RemoveFromRDPWhitelistAsync(string ipAddress)
    {
        return permittedIpAddressService.RemoveIPAddressesAsync([ipAddress]);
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

        if (!StringTools.IsPublicIPv4(ipAddress))
        {
            throw new ApiException(StatusCodes.Status400BadRequest, $"'{ipAddress}' is not an address on the internet. Only those can be blocked.");
        }

        await blockedIpAddressService.AddAsync(accountId, ipAddress, rejectedAccountId);
    }

    public Task RemoveFromServerBlocklistAsync(string ipAddress)
    {
        return blockedIpAddressService.RemoveAsync(ipAddress);
    }
}
