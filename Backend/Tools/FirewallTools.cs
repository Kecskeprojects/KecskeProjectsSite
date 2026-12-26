using Backend.Constants;
using NetFwTypeLib;
using System.Net.NetworkInformation;

namespace Backend.Tools;

public static class FirewallTools
{
    // Outside production the backend edits the developer's own firewall, so its rules are marked as such
    public static string GetRuleName(string ruleName, bool isProduction)
    {
        return isProduction ? ruleName : $"[DEBUG] {ruleName}";
    }

    // The protocol must be set before the port
    public static void ConfigureRDPWhitelistRule(INetFwRule firewallRule, string ruleName, NET_FW_IP_PROTOCOL_ protocol)
    {
        firewallRule.Name = ruleName;
        firewallRule.Action = NET_FW_ACTION_.NET_FW_ACTION_ALLOW;
        firewallRule.Direction = NET_FW_RULE_DIRECTION_.NET_FW_RULE_DIR_IN;
        firewallRule.Protocol = (int) protocol;
        firewallRule.LocalPorts = FirewallConstants.RDPPort;
        firewallRule.ApplicationName = FirewallConstants.ApplicationName;
        firewallRule.Description = FirewallConstants.RuleDescription;
    }

    // A new rule is for every protocol, port and program
    public static void ConfigureServerBlocklistRule(INetFwRule firewallRule, string ruleName)
    {
        firewallRule.Name = ruleName;
        firewallRule.Action = NET_FW_ACTION_.NET_FW_ACTION_BLOCK;
        firewallRule.Direction = NET_FW_RULE_DIRECTION_.NET_FW_RULE_DIR_IN;
        firewallRule.Description = FirewallConstants.ServerBlocklistRuleDescription;
    }

    // Without addresses there is no rule, because Windows reads an empty list as every address
    public static void SetRuleAddresses(INetFwRules firewallRules, INetFwRule newRule, List<string> ipAddresses)
    {
        INetFwRule? existingRule = firewallRules.OfType<INetFwRule>().FirstOrDefault(rule => rule.Name == newRule.Name);

        if (ipAddresses.Count == 0)
        {
            if (existingRule is not null)
            {
                firewallRules.Remove(existingRule.Name);
            }

            return;
        }

        INetFwRule firewallRule = existingRule ?? newRule;
        firewallRule.RemoteAddresses = string.Join(',', ipAddresses);
        firewallRule.Enabled = true;

        if (existingRule is null)
        {
            firewallRules.Add(newRule);
        }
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
