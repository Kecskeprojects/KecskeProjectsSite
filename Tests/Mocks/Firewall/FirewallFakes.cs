using Backend.Interface.SystemServices;
using NetFwTypeLib;
using NSubstitute;
using System.Runtime.Versioning;

namespace Tests.Mocks.Firewall;

// Firewall rules without Windows Firewall. A substitute rule keeps the last value set on a property, like the real one
[SupportedOSPlatform("windows")]
internal static class FirewallFakes
{
    public static INetFwRule RuleWith(string remoteAddresses)
    {
        INetFwRule rule = Substitute.For<INetFwRule>();
        rule.RemoteAddresses = remoteAddresses;
        return rule;
    }

    // Runs each change on the given rules in order, stopping at the first that returns false, as FirewallRuleService does
    // on the TCP and the UDP rule
    public static void ChangesRules(this IFirewallRuleService firewallRules, params INetFwRule[] rules)
    {
        _ = firewallRules.ChangeWhitelistRules(Arg.Any<WhitelistRuleChange>())
            .Returns(call => rules.All(rule => call.Arg<WhitelistRuleChange>()(rule)));
    }
}
