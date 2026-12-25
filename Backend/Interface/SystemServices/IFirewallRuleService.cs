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

    // All there are to block: the ones that aren't given are let in again. False if the rule can't be created
    bool SetBlockedAddresses(List<string> ipAddresses);
}
