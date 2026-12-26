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

    // Runs each change on the given rules in order, as FirewallRuleService does on the TCP and the UDP rule, and has no open
    // RDP connections
    public static void ChangesRules(this IFirewallRuleService firewallRules, params INetFwRule[] rules)
    {
        firewallRules.When(service => service.ChangeWhitelistRules(Arg.Any<WhitelistRuleChange>()))
            .Do(call => Array.ForEach(rules, rule => call.Arg<WhitelistRuleChange>()(rule)));
        _ = firewallRules.GetConnectedRdpAddresses().Returns(_ => []);
    }
}
