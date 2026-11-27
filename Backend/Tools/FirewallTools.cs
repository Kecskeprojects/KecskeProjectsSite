using Backend.Constants;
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

    // Outside production the backend edits the developer's own firewall, so its rules are marked as such
    public static string WhitelistRuleName(string ruleName, bool isProduction)
    {
        return isProduction ? ruleName : $"[DEBUG] {ruleName}";
    }

    // A new rule lets inbound RDP in from the localhost placeholder only, until an address is added. The protocol is set
    // before the port, because Windows rejects a port on a rule for any protocol
    public static void ConfigureWhitelistRule(INetFwRule firewallRule, string ruleName, NET_FW_IP_PROTOCOL_ protocol)
    {
        firewallRule.Name = ruleName;
        firewallRule.Enabled = true;
        firewallRule.Action = NET_FW_ACTION_.NET_FW_ACTION_ALLOW;
        firewallRule.Direction = NET_FW_RULE_DIRECTION_.NET_FW_RULE_DIR_IN;
        firewallRule.RemoteAddresses = FirewallConstants.DefaultRemoteAddress;
        firewallRule.Protocol = (int) protocol;
        firewallRule.LocalPorts = FirewallConstants.RDPPort;
        firewallRule.ApplicationName = FirewallConstants.ApplicationName;
        firewallRule.Description = FirewallConstants.RuleDescription;
    }

    // The remote addresses of the established connections to the RDP port. Behind a dual-stack listener an IPv4 client
    // shows up as an IPv4-mapped IPv6 address, so those are compared as IPv4. A set, so that checking several addresses
    // goes through the connections once
    public static HashSet<string> GetConnectedRdpAddresses(IEnumerable<TcpConnectionInformation> connections)
    {
        return connections
            .Where(c => c.State == TcpState.Established && c.LocalEndPoint.Port.ToString() == FirewallConstants.RDPPort)
            .Select(c => c.RemoteEndPoint.Address)
            .Select(a => a.IsIPv4MappedToIPv6 ? a.MapToIPv4() : a)
            .Select(a => a.ToString())
            .ToHashSet();
    }
}
