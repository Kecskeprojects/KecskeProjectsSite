using Backend.Constants;
using NetFwTypeLib;
using System.Net.NetworkInformation;

namespace Backend.Tools;

public static class FirewallTools
{
    public static void RemoveIpAddresses(ILogger logger, INetFwRule firewallRule, List<string> ipAddresses)
    {
        List<string> remainingEntries = GetRemoteAddressEntries(firewallRule);
        _ = remainingEntries.RemoveAll(entry => ipAddresses.Contains(GetAddressPart(entry)));

        firewallRule.RemoteAddresses = remainingEntries.Count > 0 ? string.Join(',', remainingEntries) : FirewallConstants.DefaultRemoteAddress;

        logger.LogInformation($"Removed the following IP addresses from the whitelist: {string.Join(", ", ipAddresses)}");
    }

    public static void AddIpAddress(ILogger logger, INetFwRule firewallRule, string ipAddress)
    {
        List<string> entries = GetRemoteAddressEntries(firewallRule);
        if (entries.Any(entry => GetAddressPart(entry) == ipAddress))
        {
            return;
        }

        // "*" (any address) would make the whitelist pointless, so it is dropped when an address is added
        _ = entries.RemoveAll(entry => entry == "*");
        entries.Add(ipAddress);
        firewallRule.RemoteAddresses = string.Join(',', entries);

        logger.LogInformation($"Added the following IP address to the whitelist: {ipAddress}");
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
    public static string GetRuleName(string ruleName, bool isProduction)
    {
        return isProduction ? ruleName : $"[DEBUG] {ruleName}";
    }

    // Allows only the localhost placeholder until an address is added; the protocol must be set before the port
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

    // Without addresses there is no rule, because an empty list would block every address
    public static void SetBlockedAddresses(INetFwRules firewallRules, INetFwRule newRule, string ruleName, List<string> ipAddresses)
    {
        INetFwRule? existingRule = firewallRules.OfType<INetFwRule>().FirstOrDefault(rule => rule.Name == ruleName);

        if (ipAddresses.Count == 0)
        {
            if (existingRule is not null)
            {
                firewallRules.Remove(ruleName);
            }

            return;
        }

        ConfigureBlockRule(existingRule ?? newRule, ruleName, ipAddresses);

        if (existingRule is null)
        {
            firewallRules.Add(newRule);
        }
    }

    // A new rule is for every protocol, port and program
    private static void ConfigureBlockRule(INetFwRule firewallRule, string ruleName, List<string> ipAddresses)
    {
        firewallRule.Name = ruleName;
        firewallRule.RemoteAddresses = string.Join(',', ipAddresses);
        firewallRule.Action = NET_FW_ACTION_.NET_FW_ACTION_BLOCK;
        firewallRule.Direction = NET_FW_RULE_DIRECTION_.NET_FW_RULE_DIR_IN;
        firewallRule.Description = FirewallConstants.BlockRuleDescription;
        firewallRule.Enabled = true;
    }

    // IPv4-mapped IPv6 addresses count as IPv4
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
