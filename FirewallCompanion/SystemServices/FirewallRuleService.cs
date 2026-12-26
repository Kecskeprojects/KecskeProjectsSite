using FirewallCompanion.Constants;
using FirewallCompanion.Interface.SystemServices;
using FirewallCompanion.Tools;
using DatabaseORM.Tools.Extensions;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using NetFwTypeLib;

namespace FirewallCompanion.SystemServices;

// Windows Firewall through its COM API; edits the machine's real firewall, so it needs admin rights
public class FirewallRuleService(IConfiguration configuration, ILogger<FirewallRuleService> logger) : IFirewallRuleService
{
    public void SetRDPWhitelist(List<string> ipAddresses)
    {
        SetRDPWhitelistRule(FirewallConstants.ruleNameTCP, NET_FW_IP_PROTOCOL_.NET_FW_IP_PROTOCOL_TCP, ipAddresses);
        SetRDPWhitelistRule(FirewallConstants.ruleNameUDP, NET_FW_IP_PROTOCOL_.NET_FW_IP_PROTOCOL_UDP, ipAddresses);
    }

    public void SetServerBlocklist(List<string> ipAddresses)
    {
        INetFwRule newRule = CreateFirewallRule();
        FirewallTools.ConfigureServerBlocklistRule(newRule, FirewallTools.GetRuleName(FirewallConstants.ServerBlocklistRuleName, configuration.IsProduction()));
        SetRuleAddresses(newRule, ipAddresses);
    }

    private void SetRDPWhitelistRule(string ruleName, NET_FW_IP_PROTOCOL_ protocol, List<string> ipAddresses)
    {
        INetFwRule newRule = CreateFirewallRule();
        FirewallTools.ConfigureRDPWhitelistRule(newRule, FirewallTools.GetRuleName(ruleName, configuration.IsProduction()), protocol);
        SetRuleAddresses(newRule, ipAddresses);
    }

    private void SetRuleAddresses(INetFwRule newRule, List<string> ipAddresses)
    {
        if (FirewallTools.SetRuleAddresses(CreateFirewallPolicy().Rules, newRule, ipAddresses))
        {
            logger.LogInformation(ipAddresses.Count == 0
                ? $"The rule \"{newRule.Name}\" was removed, as it has no address left."
                : $"The rule \"{newRule.Name}\" is now for {string.Join(", ", ipAddresses)}.");
        }
    }

    private static INetFwPolicy2 CreateFirewallPolicy()
    {
        return (INetFwPolicy2) CreateComObject(FirewallConstants.FWPolicyProgID);
    }

    private static INetFwRule CreateFirewallRule()
    {
        return (INetFwRule) CreateComObject(FirewallConstants.FWRuleProgID);
    }

    // Neither is ever null: an unknown name throws, and so does a type that can't be created
    private static object CreateComObject(string progId)
    {
        return Activator.CreateInstance(Type.GetTypeFromProgID(progId, throwOnError: true)!)!;
    }
}
