using Backend.Interface.SystemServices;
using NetFwTypeLib;
using NSubstitute;

namespace Tests.Mocks.Firewall;

// Firewall rules without Windows Firewall. A substitute rule keeps the last value set on a property, like the real one
internal static class FirewallFakes
{
    public static INetFwRule RuleWith(string remoteAddresses)
    {
        INetFwRule rule = Substitute.For<INetFwRule>();
        rule.RemoteAddresses = remoteAddresses;
        return rule;
    }

    // Runs each change on the given rules in order, as FirewallRuleService does on the TCP and the UDP rule, has no open RDP
    // connections, and takes every list of addresses to block
    public static void ChangesRules(this IFirewallRuleService firewallRules, params INetFwRule[] rules)
    {
        _ = firewallRules.ChangeWhitelistRules(Arg.Any<WhitelistRuleChange>())
            .Returns(call =>
            {
                Array.ForEach(rules, rule => call.Arg<WhitelistRuleChange>()(rule));
                return true;
            });
        _ = firewallRules.GetConnectedRdpAddresses().Returns(_ => []);
        _ = firewallRules.SetBlockedAddresses(Arg.Any<List<string>>()).Returns(true);
    }
}
