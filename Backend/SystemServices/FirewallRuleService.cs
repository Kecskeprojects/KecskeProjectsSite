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
    public void ChangeWhitelistRules(WhitelistRuleChange change)
    {
        INetFwPolicy2 firewallPolicy = CreateFirewallPolicy();
        bool isProduction = configuration.IsProduction();
        INetFwRule firewallRuleTCP = GetOrCreateFirewallRule(firewallPolicy, FirewallTools.GetRuleName(FirewallConstants.ruleNameTCP, isProduction), NET_FW_IP_PROTOCOL_.NET_FW_IP_PROTOCOL_TCP);
        INetFwRule firewallRuleUDP = GetOrCreateFirewallRule(firewallPolicy, FirewallTools.GetRuleName(FirewallConstants.ruleNameUDP, isProduction), NET_FW_IP_PROTOCOL_.NET_FW_IP_PROTOCOL_UDP);

        change(firewallRuleTCP);
        change(firewallRuleUDP);
    }

    public HashSet<string> GetConnectedRdpAddresses()
    {
        return FirewallTools.GetConnectedRdpAddresses(IPGlobalProperties.GetIPGlobalProperties().GetActiveTcpConnections());
    }

    public void SetBlockedAddresses(List<string> ipAddresses)
    {
        string ruleName = FirewallTools.GetRuleName(FirewallConstants.BlockRuleName, configuration.IsProduction());
        FirewallTools.SetBlockedAddresses(CreateFirewallPolicy().Rules, CreateFirewallRule(), ruleName, ipAddresses);
    }

    private static INetFwRule GetOrCreateFirewallRule(INetFwPolicy2 firewallPolicy, string ruleName, NET_FW_IP_PROTOCOL_ protocol)
    {
        INetFwRule? firewallRuleInstance = firewallPolicy.Rules.OfType<INetFwRule>().FirstOrDefault(x => x.Name == ruleName);
        if (firewallRuleInstance is not null)
        {
            return firewallRuleInstance;
        }

        firewallRuleInstance = CreateFirewallRule();
        FirewallTools.ConfigureWhitelistRule(firewallRuleInstance, ruleName, protocol);
        firewallPolicy.Rules.Add(firewallRuleInstance);
        return firewallRuleInstance;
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
