using Backend.Constants;
using Backend.Tools;
using NetFwTypeLib;
using NSubstitute;
using System.Collections;
using System.Net;
using System.Net.NetworkInformation;

namespace Tests.Unit.Backend.Tools;

// A rule's addresses are one comma-separated string, and Windows reports a single address with its mask
// ("1.2.3.4/255.255.255.255"). A substitute rule keeps the last string set, like the real one
public class FirewallToolsTests
{
    private const string Mask = "/255.255.255.255";

    #region New rules
    [Theory]
    [InlineData(true, "RDP Whitelist TCP")]
    [InlineData(false, "[DEBUG] RDP Whitelist TCP")]
    public void GetRuleName_ProductionOrNot_MarksOnlyTheDevelopmentRules(bool isProduction, string expected)
    {
        Assert.Equal(expected, FirewallTools.GetRuleName(FirewallConstants.ruleNameTCP, isProduction));
    }

    // A rule that let traffic out instead of in, blocked it, or opened another port would break the whitelist silently
    [Fact]
    public void ConfigureRDPWhitelistRule_NewRule_AllowsInboundRdp()
    {
        INetFwRule rule = Substitute.For<INetFwRule>();

        FirewallTools.ConfigureRDPWhitelistRule(rule, "RDP Whitelist UDP", NET_FW_IP_PROTOCOL_.NET_FW_IP_PROTOCOL_UDP);

        Assert.Equal("RDP Whitelist UDP", rule.Name);
        Assert.Equal(NET_FW_ACTION_.NET_FW_ACTION_ALLOW, rule.Action);
        Assert.Equal(NET_FW_RULE_DIRECTION_.NET_FW_RULE_DIR_IN, rule.Direction);
        Assert.Equal((int) NET_FW_IP_PROTOCOL_.NET_FW_IP_PROTOCOL_UDP, rule.Protocol);
        Assert.Equal("3389", rule.LocalPorts);
        // These two also make the compiler embed the members in this assembly's copy of the interop types: it embeds only
        // the members an assembly uses, and the substitute is made from this copy, so without them the backend's setters
        // would be missing on it (MissingMethodException)
        Assert.Equal(@"%SystemRoot%\system32\svchost.exe", rule.ApplicationName);
        Assert.Equal(FirewallConstants.RuleDescription, rule.Description);
    }

    // Windows rejects a port on a rule for any protocol, which is what a new rule starts with
    [Fact]
    public void ConfigureRDPWhitelistRule_NewRule_SetsTheProtocolBeforeThePort()
    {
        INetFwRule rule = Substitute.For<INetFwRule>();

        FirewallTools.ConfigureRDPWhitelistRule(rule, "RDP Whitelist TCP", NET_FW_IP_PROTOCOL_.NET_FW_IP_PROTOCOL_TCP);

        Received.InOrder(() =>
        {
            rule.Protocol = (int) NET_FW_IP_PROTOCOL_.NET_FW_IP_PROTOCOL_TCP;
            rule.LocalPorts = "3389";
        });
    }

    [Fact]
    public void ConfigureServerBlocklistRule_NewRule_BlocksInboundTraffic()
    {
        INetFwRule rule = Substitute.For<INetFwRule>();

        FirewallTools.ConfigureServerBlocklistRule(rule, "Server Blocklist");

        Assert.Equal("Server Blocklist", rule.Name);
        Assert.Equal(NET_FW_ACTION_.NET_FW_ACTION_BLOCK, rule.Action);
        Assert.Equal(NET_FW_RULE_DIRECTION_.NET_FW_RULE_DIR_IN, rule.Direction);
        Assert.Equal(FirewallConstants.ServerBlocklistRuleDescription, rule.Description);
    }
    #endregion

    #region SetRuleAddresses
    // The reads also embed the members in this assembly's copy of the interop types (see ConfigureRDPWhitelistRule's test)
    [Fact]
    public void SetRuleAddresses_NoRuleYet_AddsTheNewOneThatAlreadyHasTheAddresses()
    {
        INetFwRules rules = RulesWith(RuleNamed("Another rule"));
        INetFwRule newRule = RuleNamed("Server Blocklist");
        string? addressesWhenAdded = null;
        rules.When(r => r.Add(newRule)).Do(_ => addressesWhenAdded = newRule.RemoteAddresses);

        FirewallTools.SetRuleAddresses(rules, newRule, ["1.2.3.4", "5.6.7.8"]);

        Assert.Equal("1.2.3.4,5.6.7.8", addressesWhenAdded);
        Assert.True(newRule.Enabled);
    }

    [Fact]
    public void SetRuleAddresses_ExistingRule_ReplacesItsAddresses()
    {
        INetFwRule existingRule = RuleNamed("Server Blocklist");
        existingRule.RemoteAddresses = $"1.2.3.4{Mask},9.9.9.9{Mask}";
        INetFwRules rules = RulesWith(RuleNamed("Another rule"), existingRule);

        FirewallTools.SetRuleAddresses(rules, RuleNamed("Server Blocklist"), ["1.2.3.4", "5.6.7.8"]);

        Assert.Equal("1.2.3.4,5.6.7.8", existingRule.RemoteAddresses);
        rules.DidNotReceiveWithAnyArgs().Add(default!);
    }

    // An empty address list means any address, which would block everyone, or let everyone in over RDP
    [Fact]
    public void SetRuleAddresses_NoAddressLeft_RemovesTheRuleAndNeverEmptiesIt()
    {
        INetFwRule existingRule = RuleNamed("Server Blocklist");
        existingRule.RemoteAddresses = $"1.2.3.4{Mask}";
        INetFwRules rules = RulesWith(RuleNamed("Another rule"), existingRule);

        FirewallTools.SetRuleAddresses(rules, RuleNamed("Server Blocklist"), []);

        rules.Received(1).Remove("Server Blocklist");
        Assert.Equal($"1.2.3.4{Mask}", existingRule.RemoteAddresses);
        rules.DidNotReceiveWithAnyArgs().Add(default!);
    }

    [Fact]
    public void SetRuleAddresses_NoAddressAndNoRule_ChangesNothing()
    {
        INetFwRules rules = RulesWith(RuleNamed("Another rule"));

        FirewallTools.SetRuleAddresses(rules, RuleNamed("Server Blocklist"), []);

        rules.DidNotReceiveWithAnyArgs().Add(default!);
        rules.DidNotReceiveWithAnyArgs().Remove(default!);
    }

    private static INetFwRule RuleNamed(string name)
    {
        INetFwRule rule = Substitute.For<INetFwRule>();
        rule.Name = name;
        return rule;
    }

    private static INetFwRules RulesWith(params INetFwRule[] ruleList)
    {
        INetFwRules rules = Substitute.For<INetFwRules>();
        _ = ((IEnumerable) rules).GetEnumerator().Returns(_ => ruleList.GetEnumerator());
        return rules;
    }
    #endregion

    #region GetConnectedRdpAddresses
    [Fact]
    public void GetConnectedRdpAddresses_Connections_KeepsTheEstablishedOnesToTheRdpPort()
    {
        TcpConnectionInformation[] connections =
        [
            Connection(TcpState.Established, 3389, "1.2.3.4"),
            Connection(TcpState.Established, 443, "5.6.7.8"),
            Connection(TcpState.TimeWait, 3389, "9.9.9.9"),
            Connection(TcpState.Established, 3389, "1.2.3.4"),
        ];

        Assert.Equal(["1.2.3.4"], FirewallTools.GetConnectedRdpAddresses(connections));
    }

    // Behind a dual-stack listener an IPv4 client shows up as ::ffff:1.2.3.4, while the whitelist holds 1.2.3.4
    [Fact]
    public void GetConnectedRdpAddresses_IPv4MappedAddress_IsGivenAsIPv4()
    {
        Assert.Equal(["1.2.3.4"], FirewallTools.GetConnectedRdpAddresses([Connection(TcpState.Established, 3389, "::ffff:1.2.3.4")]));
    }

    private static TcpConnectionInformation Connection(TcpState state, int localPort, string remoteAddress)
    {
        TcpConnectionInformation connection = Substitute.For<TcpConnectionInformation>();
        _ = connection.State.Returns(state);
        _ = connection.LocalEndPoint.Returns(new IPEndPoint(IPAddress.Parse("10.0.0.2"), localPort));
        _ = connection.RemoteEndPoint.Returns(new IPEndPoint(IPAddress.Parse(remoteAddress), 50000));
        return connection;
    }
    #endregion
}
