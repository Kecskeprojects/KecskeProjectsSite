using NetFwTypeLib;

namespace Backend.Interface.SystemServices;

/// <summary>
/// A change to one whitelist rule; a delegate, because an Action over an interop type can't reach the tests (CS1769)
/// </summary>
public delegate void WhitelistRuleChange(INetFwRule firewallRule);

/// <summary>
/// The RDP whitelist rules in Windows Firewall and the open RDP connections, behind an interface so the tests can use their own
/// </summary>
public interface IFirewallRuleService
{
    /// <summary>
    /// Runs the change on the TCP and the UDP rule, creating a missing one; false if one can't be created
    /// </summary>
    bool ChangeWhitelistRules(WhitelistRuleChange change);

    /// <summary>
    /// The addresses with an open RDP connection to this machine
    /// </summary>
    HashSet<string> GetConnectedRdpAddresses();
}
