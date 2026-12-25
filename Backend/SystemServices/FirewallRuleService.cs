using Backend.Constants;
using Backend.Interface.SystemServices;
using Backend.Tools;
using DatabaseORM.Tools.Extensions;
using NetFwTypeLib;
using System.Net.NetworkInformation;

namespace Backend.SystemServices;

// Windows Firewall through its COM API; edits the machine's real firewall, so it needs admin rights
public class FirewallRuleService(ILogger<FirewallRuleService> logger, IConfiguration configuration) : IFirewallRuleService
{
    public bool ChangeWhitelistRules(WhitelistRuleChange change)
    {
        INetFwPolicy2? firewallPolicy = GetFirewallPolicy();
        if (firewallPolicy is null)
        {
            return false;
        }

        bool isProduction = configuration.IsProduction();
        INetFwRule? firewallRuleTCP = GetOrCreateFirewallRule(firewallPolicy, FirewallTools.GetRuleName(FirewallConstants.ruleNameTCP, isProduction), NET_FW_IP_PROTOCOL_.NET_FW_IP_PROTOCOL_TCP);
        INetFwRule? firewallRuleUDP = GetOrCreateFirewallRule(firewallPolicy, FirewallTools.GetRuleName(FirewallConstants.ruleNameUDP, isProduction), NET_FW_IP_PROTOCOL_.NET_FW_IP_PROTOCOL_UDP);

        if (firewallRuleTCP is null || firewallRuleUDP is null)
        {
            return false;
        }

        change(firewallRuleTCP);
        change(firewallRuleUDP);
        return true;
    }

    public HashSet<string> GetConnectedRdpAddresses()
    {
        return FirewallTools.GetConnectedRdpAddresses(IPGlobalProperties.GetIPGlobalProperties().GetActiveTcpConnections());
    }

    public bool SetBlockedAddresses(List<string> ipAddresses)
    {
        INetFwPolicy2? firewallPolicy = GetFirewallPolicy();
        INetFwRule? newRule = CreateFirewallRule();
        if (firewallPolicy is null || newRule is null)
        {
            return false;
        }

        string ruleName = FirewallTools.GetRuleName(FirewallConstants.BlockRuleName, configuration.IsProduction());
        FirewallTools.SetBlockedAddresses(firewallPolicy.Rules, newRule, ruleName, ipAddresses);
        return true;
    }

    private INetFwPolicy2? GetFirewallPolicy()
    {
        Type? fwPolicy = Type.GetTypeFromProgID(FirewallConstants.FWPolicyProgID);
        if (fwPolicy is null)
        {
            logger.LogError("Failed to get type for firewall list.");
            return null;
        }

        INetFwPolicy2? firewallPolicy = (INetFwPolicy2?) Activator.CreateInstance(fwPolicy);
        if (firewallPolicy is null)
        {
            logger.LogError("Failed to create firewall policy instance.");
        }

        return firewallPolicy;
    }

    private INetFwRule? GetOrCreateFirewallRule(INetFwPolicy2 firewallPolicy, string ruleName, NET_FW_IP_PROTOCOL_ protocol)
    {
        INetFwRule? firewallRuleInstance = firewallPolicy.Rules.OfType<INetFwRule>().FirstOrDefault(x => x.Name == ruleName);
        if (firewallRuleInstance is not null)
        {
            return firewallRuleInstance;
        }

        firewallRuleInstance = CreateFirewallRule();
        if (firewallRuleInstance is null)
        {
            return null;
        }

        FirewallTools.ConfigureWhitelistRule(firewallRuleInstance, ruleName, protocol);
        firewallPolicy.Rules.Add(firewallRuleInstance);
        return firewallRuleInstance;
    }

    private INetFwRule? CreateFirewallRule()
    {
        Type? fwRuleType = Type.GetTypeFromProgID(FirewallConstants.FWRuleProgID);
        if (fwRuleType is null)
        {
            logger.LogError("Failed to get type for firewall rule creation.");
            return null;
        }

        INetFwRule? firewallRule = (INetFwRule?) Activator.CreateInstance(fwRuleType);
        if (firewallRule is null)
        {
            logger.LogError("Failed to create firewall rule instance.");
        }

        return firewallRule;
    }
}
