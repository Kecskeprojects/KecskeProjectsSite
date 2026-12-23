using NetFwTypeLib;

namespace Backend.Interface.SystemServices;

// A delegate, because an Action over an interop type can't reach the tests (CS1769)
public delegate void WhitelistRuleChange(INetFwRule firewallRule);

// An interface, so the tests never touch the real firewall
public interface IFirewallRuleService
{
    // On the TCP and the UDP rule, creating a missing one; false if one can't be created
    bool ChangeWhitelistRules(WhitelistRuleChange change);

    HashSet<string> GetConnectedRdpAddresses();
}
