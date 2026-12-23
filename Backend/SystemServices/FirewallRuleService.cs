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

        bool isProduction = configuration.IsProduction();
        INetFwRule? firewallRuleTCP = GetOrCreateFirewallRule(firewallPolicy, FirewallTools.GetWhitelistRuleName(FirewallConstants.ruleNameTCP, isProduction), NET_FW_IP_PROTOCOL_.NET_FW_IP_PROTOCOL_TCP);
        INetFwRule? firewallRuleUDP = GetOrCreateFirewallRule(firewallPolicy, FirewallTools.GetWhitelistRuleName(FirewallConstants.ruleNameUDP, isProduction), NET_FW_IP_PROTOCOL_.NET_FW_IP_PROTOCOL_UDP);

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

    private INetFwRule? GetOrCreateFirewallRule(INetFwPolicy2 firewallPolicy, string ruleName, NET_FW_IP_PROTOCOL_ protocol)
    {
        INetFwRule? firewallRuleInstance = firewallPolicy.Rules.OfType<INetFwRule>().FirstOrDefault(x => x.Name == ruleName);
        if (firewallRuleInstance is not null)
        {
            return firewallRuleInstance;
        }

        Type? fwRuleType = Type.GetTypeFromProgID(FirewallConstants.FWRuleProgID);
        if (fwRuleType is null)
        {
            logger.LogError("Failed to get type for firewall rule creation.");
            return null;
        }

        firewallRuleInstance = (INetFwRule?) Activator.CreateInstance(fwRuleType);
        if (firewallRuleInstance is null)
        {
            logger.LogError("Failed to create firewall rule instance.");
            return null;
        }

        FirewallTools.ConfigureWhitelistRule(firewallRuleInstance, ruleName, protocol);
        firewallPolicy.Rules.Add(firewallRuleInstance);
        return firewallRuleInstance;
    }
}
