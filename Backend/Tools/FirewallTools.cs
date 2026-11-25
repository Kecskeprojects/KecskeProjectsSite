using Backend.Constants;
using DatabaseORM.Tools.Extensions;
using NetFwTypeLib;
using System.Net.NetworkInformation;
using System.Runtime.Versioning;

namespace Backend.Tools;

[SupportedOSPlatform("windows")]
public static class FirewallTools
{
    public static bool RemoveExpiredIpAddresses(ILogger logger, INetFwRule firewallRule, List<string> expiredIps)
    {
        List<string> remainingEntries = GetRemoteAddressEntries(firewallRule);
        _ = remainingEntries.RemoveAll(entry => expiredIps.Contains(GetAddressPart(entry)));

        firewallRule.RemoteAddresses = remainingEntries.Count > 0 ? string.Join(',', remainingEntries) : FirewallConstants.DefaultRemoteAddress;

        logger.LogInformation($"Removed the following IP addresses from the whitelist: {string.Join(", ", expiredIps)}");
        return true;
    }

    public static bool AddIpAddress(ILogger logger, INetFwRule firewallRule, string ipAddress)
    {
        List<string> entries = GetRemoteAddressEntries(firewallRule);
        if (entries.Any(entry => GetAddressPart(entry) == ipAddress))
        {
            return true;
        }

        // "*" (any address) would make the whitelist pointless, so it is dropped when an address is added
        _ = entries.RemoveAll(entry => entry == "*");
        entries.Add(ipAddress);
        firewallRule.RemoteAddresses = string.Join(',', entries);

        logger.LogInformation($"Added the following IP address to the whitelist: {ipAddress}");
        return true;
    }

    private static List<string> GetRemoteAddressEntries(INetFwRule firewallRule)
    {
        return firewallRule.RemoteAddresses.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToList();
    }

    // Windows reports single addresses with their mask (e.g. "1.2.3.4/255.255.255.255"), so only the part before "/" is compared
    private static string GetAddressPart(string remoteAddressEntry)
    {
        return remoteAddressEntry.Split('/')[0];
    }

    public static bool ProcessFirewallRuleChange(ILogger logger, IConfiguration configuration, Func<INetFwRule, bool> changeLogic)
    {
        Type? fwPolicy = Type.GetTypeFromProgID(FirewallConstants.FWPolicyProgID);
        if (fwPolicy is null)
        {
            logger.LogError("Failed to get type for firewall list.");
            return false;
        }

        INetFwPolicy2? firewallPolicy = (INetFwPolicy2?) Activator.CreateInstance(fwPolicy);

        if (firewallPolicy is null)
        {
            logger.LogError("Failed to create firewall policy instance.");
            return false;
        }

        INetFwRule? firewallRuleTCP = GetOrCreateFirewallRule(logger, configuration, firewallPolicy, FirewallConstants.ruleNameTCP, NET_FW_IP_PROTOCOL_.NET_FW_IP_PROTOCOL_TCP);
        INetFwRule? firewallRuleUDP = GetOrCreateFirewallRule(logger, configuration, firewallPolicy, FirewallConstants.ruleNameUDP, NET_FW_IP_PROTOCOL_.NET_FW_IP_PROTOCOL_UDP);

        return firewallRuleTCP is not null && changeLogic(firewallRuleTCP)
            && firewallRuleUDP is not null && changeLogic(firewallRuleUDP);
    }

    private static INetFwRule? GetOrCreateFirewallRule(ILogger logger, IConfiguration configuration, INetFwPolicy2 firewallPolicy, string ruleName, NET_FW_IP_PROTOCOL_ protocol)
    {
        ruleName =
            configuration.IsProduction()
                ? ruleName
                : $"[DEBUG] {ruleName}";

        INetFwRule? firewallRuleInstance = firewallPolicy.Rules.OfType<INetFwRule>().FirstOrDefault(x => x.Name == ruleName);
        if (firewallRuleInstance == null)
        {
            Type? fwRuleType = Type.GetTypeFromProgID(FirewallConstants.FWRuleProgID);
            if (fwRuleType is null)
            {
                logger.LogError("Failed to get type for firewall rule creation.");
                return null;
            }
            firewallRuleInstance = CreateFirewallRule(logger, fwRuleType, ruleName, protocol);
            if (firewallRuleInstance == null)
            {
                return null;
            }

            firewallPolicy.Rules.Add(firewallRuleInstance);
        }

        return firewallRuleInstance;
    }

    private static INetFwRule? CreateFirewallRule(ILogger logger, Type fwRuleType, string ruleName, NET_FW_IP_PROTOCOL_ protocol)
    {
        INetFwRule? firewallRuleInstance = (INetFwRule?) Activator.CreateInstance(fwRuleType);
        if (firewallRuleInstance is null)
        {
            logger.LogError("Failed to create firewall rule instance.");
            return null;
        }
        firewallRuleInstance.Name = ruleName;
        firewallRuleInstance.Enabled = true;
        firewallRuleInstance.Action = NET_FW_ACTION_.NET_FW_ACTION_ALLOW;
        firewallRuleInstance.Direction = NET_FW_RULE_DIRECTION_.NET_FW_RULE_DIR_IN;
        firewallRuleInstance.RemoteAddresses = FirewallConstants.DefaultRemoteAddress;
        firewallRuleInstance.Protocol = (int) protocol;
        firewallRuleInstance.LocalPorts = FirewallConstants.RDPPort;
        firewallRuleInstance.ApplicationName = FirewallConstants.ApplicationName;
        firewallRuleInstance.Description = FirewallConstants.RuleDescription;
        return firewallRuleInstance;
    }

    // A set, so that checking several addresses reads the connection table only once
    public static HashSet<string> GetConnectedRdpAddresses()
    {
        return IPGlobalProperties.GetIPGlobalProperties()
            .GetActiveTcpConnections()
            .Where(c => c.State == TcpState.Established && c.LocalEndPoint.Port.ToString() == FirewallConstants.RDPPort)
            .Select(c => c.RemoteEndPoint.Address)
            .Select(a => a.IsIPv4MappedToIPv6 ? a.MapToIPv4() : a)
            .Select(a => a.ToString())
            .ToHashSet();
    }
}
