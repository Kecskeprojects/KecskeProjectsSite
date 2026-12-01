using NetFwTypeLib;

namespace Backend.Interface.SystemServices;

/// <summary>
/// A change to one whitelist rule; a delegate, because a Func over an interop type can't reach the tests (CS1769)
/// </summary>
public delegate bool WhitelistRuleChange(INetFwRule firewallRule);

/// <summary>
/// The RDP whitelist rules in Windows Firewall, behind an interface so the tests can use rules of their own
/// </summary>
public interface IFirewallRuleService
{
    /// <summary>
    /// Runs the change on the TCP and the UDP rule, creating a missing one; false if anything fails
    /// </summary>
    bool ChangeWhitelistRules(WhitelistRuleChange change);
}
