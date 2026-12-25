using Backend.Constants;
using Backend.Tools;
using Microsoft.Extensions.Logging.Abstractions;
using NetFwTypeLib;
using NSubstitute;
using System.Collections;
using System.Net;
using System.Net.NetworkInformation;
using static Tests.Mocks.Firewall.FirewallFakes;

namespace Tests.Unit.Backend.Tools;

// A rule's addresses are one comma-separated string, and Windows reports a single address with its mask
// ("1.2.3.4/255.255.255.255"). A substitute rule keeps the last string set, like the real one
public class FirewallToolsTests
{
    private const string Mask = "/255.255.255.255";

    #region RemoveIpAddresses
    [Fact]
    public void RemoveIpAddresses_OneAddress_RemovesOnlyThatOne()
    {
        INetFwRule rule = RuleWith($"1.2.3.4{Mask},5.6.7.8{Mask}");

        FirewallTools.RemoveIpAddresses(NullLogger.Instance, rule, ["1.2.3.4"]);

        Assert.Equal($"5.6.7.8{Mask}", rule.RemoteAddresses);
    }

    // Matching by substring removed 11.2.3.45 and 21.2.3.4 too when 1.2.3.4 expired (fixed 2026-11-15)
    [Fact]
    public void RemoveIpAddresses_AddressesContainingTheRemovedOne_StayWhitelisted()
    {
        INetFwRule rule = RuleWith($"11.2.3.45{Mask},1.2.3.4{Mask},21.2.3.4{Mask}");

        FirewallTools.RemoveIpAddresses(NullLogger.Instance, rule, ["1.2.3.4"]);

        Assert.Equal($"11.2.3.45{Mask},21.2.3.4{Mask}", rule.RemoteAddresses);
    }

    [Fact]
    public void RemoveIpAddresses_SeveralAddresses_RemovesThemAll()
    {
        INetFwRule rule = RuleWith($"1.2.3.4{Mask},5.6.7.8{Mask},9.9.9.9{Mask}");

        FirewallTools.RemoveIpAddresses(NullLogger.Instance, rule, ["1.2.3.4", "9.9.9.9"]);

        Assert.Equal($"5.6.7.8{Mask}", rule.RemoteAddresses);
    }

    [Fact]
    public void RemoveIpAddresses_EntriesWithoutMaskOrWithSpaces_AreMatchedToo()
    {
        INetFwRule rule = RuleWith($"1.2.3.4, 5.6.7.8{Mask}");

        FirewallTools.RemoveIpAddresses(NullLogger.Instance, rule, ["1.2.3.4"]);

        Assert.Equal($"5.6.7.8{Mask}", rule.RemoteAddresses);
    }

    // A rule's address list can't be empty, and "*" would let every address in
    [Fact]
    public void RemoveIpAddresses_LastAddress_LeavesTheLocalhostPlaceholder()
    {
        INetFwRule rule = RuleWith($"1.2.3.4{Mask}");

        FirewallTools.RemoveIpAddresses(NullLogger.Instance, rule, ["1.2.3.4"]);

        Assert.Equal(FirewallConstants.DefaultRemoteAddress, rule.RemoteAddresses);
    }

    [Fact]
    public void RemoveIpAddresses_AddressNotInTheRule_KeepsTheOthers()
    {
        INetFwRule rule = RuleWith($"5.6.7.8{Mask}");

        FirewallTools.RemoveIpAddresses(NullLogger.Instance, rule, ["1.2.3.4"]);

        Assert.Equal($"5.6.7.8{Mask}", rule.RemoteAddresses);
    }
    #endregion

    #region AddIpAddress
    [Fact]
    public void AddIpAddress_NewAddress_AppendsIt()
    {
        INetFwRule rule = RuleWith($"{FirewallConstants.DefaultRemoteAddress}{Mask}");

        FirewallTools.AddIpAddress(NullLogger.Instance, rule, "1.2.3.4");

        Assert.Equal($"{FirewallConstants.DefaultRemoteAddress}{Mask},1.2.3.4", rule.RemoteAddresses);
    }

    [Theory]
    [InlineData($"1.2.3.4{Mask}")]
    [InlineData("1.2.3.4")]
    public void AddIpAddress_AddressAlreadyInTheRule_DoesNotRewriteTheRule(string existingEntry)
    {
        INetFwRule rule = RuleWith($"5.6.7.8{Mask},{existingEntry}");
        rule.ClearReceivedCalls();

        FirewallTools.AddIpAddress(NullLogger.Instance, rule, "1.2.3.4");

        rule.DidNotReceive().RemoteAddresses = Arg.Any<string>();
    }

    // 11.2.3.45 in the rule doesn't mean 1.2.3.4 is
    [Fact]
    public void AddIpAddress_OnlyALongerAddressInTheRule_AddsIt()
    {
        INetFwRule rule = RuleWith($"11.2.3.45{Mask}");

        FirewallTools.AddIpAddress(NullLogger.Instance, rule, "1.2.3.4");

        Assert.Equal($"11.2.3.45{Mask},1.2.3.4", rule.RemoteAddresses);
    }

    [Fact]
    public void AddIpAddress_RuleOpenToAnyAddress_ReplacesTheWildcard()
    {
        INetFwRule rule = RuleWith("*");

        FirewallTools.AddIpAddress(NullLogger.Instance, rule, "1.2.3.4");

        Assert.Equal("1.2.3.4", rule.RemoteAddresses);
    }
    #endregion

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
    public void ConfigureWhitelistRule_NewRule_AllowsInboundRdpFromTheLocalhostPlaceholderOnly()
    {
        INetFwRule rule = Substitute.For<INetFwRule>();

        FirewallTools.ConfigureWhitelistRule(rule, "RDP Whitelist UDP", NET_FW_IP_PROTOCOL_.NET_FW_IP_PROTOCOL_UDP);

        Assert.Equal("RDP Whitelist UDP", rule.Name);
        Assert.True(rule.Enabled);
        Assert.Equal(NET_FW_ACTION_.NET_FW_ACTION_ALLOW, rule.Action);
        Assert.Equal(NET_FW_RULE_DIRECTION_.NET_FW_RULE_DIR_IN, rule.Direction);
        Assert.Equal("127.0.0.1", rule.RemoteAddresses);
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
    public void ConfigureWhitelistRule_NewRule_SetsTheProtocolBeforeThePort()
    {
        INetFwRule rule = Substitute.For<INetFwRule>();

        FirewallTools.ConfigureWhitelistRule(rule, "RDP Whitelist TCP", NET_FW_IP_PROTOCOL_.NET_FW_IP_PROTOCOL_TCP);

        Received.InOrder(() =>
        {
            rule.Protocol = (int) NET_FW_IP_PROTOCOL_.NET_FW_IP_PROTOCOL_TCP;
            rule.LocalPorts = "3389";
        });
    }
    #endregion

    #region SetBlockedAddresses
    // The reads also embed the members in this assembly's copy of the interop types (see ConfigureWhitelistRule's test)
    [Fact]
    public void SetBlockedAddresses_NoRuleYet_AddsOneThatAlreadyHasTheAddresses()
    {
        INetFwRules rules = RulesWith(RuleNamed("Another rule"));
        INetFwRule newRule = Substitute.For<INetFwRule>();
        string? addressesWhenAdded = null;
        rules.When(r => r.Add(newRule)).Do(_ => addressesWhenAdded = newRule.RemoteAddresses);

        FirewallTools.SetBlockedAddresses(rules, newRule, "IP Blocklist", ["1.2.3.4", "5.6.7.8"]);

        Assert.Equal("1.2.3.4,5.6.7.8", addressesWhenAdded);
        Assert.Equal("IP Blocklist", newRule.Name);
        Assert.True(newRule.Enabled);
        Assert.Equal(NET_FW_ACTION_.NET_FW_ACTION_BLOCK, newRule.Action);
        Assert.Equal(NET_FW_RULE_DIRECTION_.NET_FW_RULE_DIR_IN, newRule.Direction);
        Assert.Equal(FirewallConstants.BlockRuleDescription, newRule.Description);
    }

    [Fact]
    public void SetBlockedAddresses_ExistingRule_ReplacesItsAddresses()
    {
        INetFwRule blockRule = RuleNamed("IP Blocklist");
        blockRule.RemoteAddresses = $"1.2.3.4{Mask},9.9.9.9{Mask}";
        INetFwRules rules = RulesWith(RuleNamed("Another rule"), blockRule);

        FirewallTools.SetBlockedAddresses(rules, Substitute.For<INetFwRule>(), "IP Blocklist", ["1.2.3.4", "5.6.7.8"]);

        Assert.Equal("1.2.3.4,5.6.7.8", blockRule.RemoteAddresses);
        rules.DidNotReceiveWithAnyArgs().Add(default!);
    }

    // An empty address list means any address, which would block everyone
    [Fact]
    public void SetBlockedAddresses_NoAddressLeft_RemovesTheRuleAndNeverEmptiesIt()
    {
        INetFwRule blockRule = RuleNamed("IP Blocklist");
        blockRule.RemoteAddresses = $"1.2.3.4{Mask}";
        INetFwRules rules = RulesWith(RuleNamed("Another rule"), blockRule);

        FirewallTools.SetBlockedAddresses(rules, Substitute.For<INetFwRule>(), "IP Blocklist", []);

        rules.Received(1).Remove("IP Blocklist");
        Assert.Equal($"1.2.3.4{Mask}", blockRule.RemoteAddresses);
        rules.DidNotReceiveWithAnyArgs().Add(default!);
    }

    [Fact]
    public void SetBlockedAddresses_NoAddressAndNoRule_ChangesNothing()
    {
        INetFwRules rules = RulesWith(RuleNamed("Another rule"));

        FirewallTools.SetBlockedAddresses(rules, Substitute.For<INetFwRule>(), "IP Blocklist", []);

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
