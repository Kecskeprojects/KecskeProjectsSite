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
    /// <exception cref="ApiException">400 if the address isn't an IPv4 address in the form Windows Firewall accepts</exception>
    public async Task<bool> AddRDPRule(int accountId, string ipAddress)
    {
        if (!StringTools.ValidateIPv4(ipAddress))
        {
            throw new ApiException(StatusCodes.Status400BadRequest, $"'{ipAddress}' is not an IPv4 address. Only IPv4 addresses can be whitelisted.");
        }

        // The database entry comes first: one without a firewall entry does no harm and expires, but a firewall entry
        // without a database entry would never be removed
        int expirationMinutes = configuration.GetValue<int>(ConfigurationKeys.RDPAccessExpirationMinutesKey);
        DateTime expiresOnUtc = timeProvider.GetUtcNow().UtcDateTime.AddMinutes(expirationMinutes);
        await permittedIpAddressService.AddAsync(accountId, ipAddress, expiresOnUtc);

        return FirewallTools.ProcessFirewallRuleChange(
            logger,
            configuration,
            (firewallRule) => FirewallTools.AddIpAddress(logger, firewallRule, ipAddress));
    }

    public async Task<bool> RemoveExpiredRDPRules()
    {
        List<string> expiredIPs = await permittedIpAddressService.GetExpiredIPAddressesAsync(timeProvider.GetUtcNow().UtcDateTime);

        // An expired address with an open RDP connection stays whitelisted until the connection ends
        HashSet<string> currentlyConnected = FirewallTools.GetConnectedRdpAddresses();
        expiredIPs = [.. expiredIPs.Where(ip => !currentlyConnected.Contains(ip))];

        if (CollectionTools.IsNullOrEmpty(expiredIPs))
        {
            return true;
        }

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

        await permittedIpAddressService.RemoveIPAddressesAsync(expiredIPs);
        return true;
    }
}
