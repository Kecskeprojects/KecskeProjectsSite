using Backend.Constants;
using Backend.Interface.SystemServices;
using Backend.Tools;
using DatabaseORM.Tools.Extensions;
using NetFwTypeLib;
using System.Net.NetworkInformation;

namespace Backend.SystemServices;

// Windows Firewall through its COM API; edits the machine's real firewall, so it needs admin rights
public class FirewallRuleService(IConfiguration configuration) : IFirewallRuleService
{
    public HashSet<string> GetConnectedRdpAddresses()
    {
        return FirewallTools.GetConnectedRdpAddresses(IPGlobalProperties.GetIPGlobalProperties().GetActiveTcpConnections());
    }

    public void SetRDPWhitelist(List<string> ipAddresses)
    {
        SetWhitelistRule(FirewallConstants.ruleNameTCP, NET_FW_IP_PROTOCOL_.NET_FW_IP_PROTOCOL_TCP, ipAddresses);
        SetWhitelistRule(FirewallConstants.ruleNameUDP, NET_FW_IP_PROTOCOL_.NET_FW_IP_PROTOCOL_UDP, ipAddresses);
    }

    public void SetBlockedAddresses(List<string> ipAddresses)
    {
        INetFwRule newRule = CreateFirewallRule();
        FirewallTools.ConfigureBlockRule(newRule, FirewallTools.GetRuleName(FirewallConstants.BlockRuleName, configuration.IsProduction()));
        FirewallTools.SetRuleAddresses(CreateFirewallPolicy().Rules, newRule, ipAddresses);
    }

    private void SetWhitelistRule(string ruleName, NET_FW_IP_PROTOCOL_ protocol, List<string> ipAddresses)
    {
        INetFwRule newRule = CreateFirewallRule();
        FirewallTools.ConfigureWhitelistRule(newRule, FirewallTools.GetRuleName(ruleName, configuration.IsProduction()), protocol);
        FirewallTools.SetRuleAddresses(CreateFirewallPolicy().Rules, newRule, ipAddresses);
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
