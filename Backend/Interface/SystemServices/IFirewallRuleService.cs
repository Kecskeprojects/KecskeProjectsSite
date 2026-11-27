using NetFwTypeLib;
using System.Runtime.Versioning;

namespace Backend.Interface.SystemServices;

/// <summary>
/// A change to one whitelist rule; false if it failed. A delegate of its own instead of Func&lt;INetFwRule, bool&gt;:
/// the interop types are embedded in each assembly that uses them, and a generic type over an embedded interop type
/// can't be passed from one assembly to another (CS1769), so the tests couldn't call a method that takes the Func.
/// </summary>
public delegate bool WhitelistRuleChange(INetFwRule firewallRule);

/// <summary>
/// The RDP whitelist rules in Windows Firewall. FirewallRuleService is the one implementation; the interface lets the
/// tests whitelist and expire addresses on rules of their own, without touching the machine's firewall.
/// </summary>
[SupportedOSPlatform("windows")]
public interface IFirewallRuleService
{
    /// <summary>
    /// Runs the change on the TCP and then on the UDP whitelist rule, creating a rule that is missing. False if a rule
    /// can't be read or created, or the change returns false.
    /// </summary>
    bool ChangeWhitelistRules(WhitelistRuleChange change);
}
