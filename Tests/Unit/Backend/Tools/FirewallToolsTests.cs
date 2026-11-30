using Backend.Constants;
using Backend.Tools;
using Microsoft.Extensions.Logging.Abstractions;
using NetFwTypeLib;
using NSubstitute;
using System.Net;
using System.Net.NetworkInformation;
using System.Runtime.Versioning;
using static Tests.Mocks.Firewall.FirewallFakes;

namespace Tests.Unit.Backend.Tools;

// A rule's addresses are one comma-separated string, and Windows reports a single address with its mask
// ("1.2.3.4/255.255.255.255"). A substitute rule keeps the last string set, like the real one
[SupportedOSPlatform("windows")]
public class FirewallToolsTests
{
    private const string Mask = "/255.255.255.255";

    #region RemoveExpiredIpAddresses
    [Fact]
    public void RemoveExpiredIpAddresses_ExpiredAddress_RemovesOnlyThatOne()
    {
        INetFwRule rule = RuleWith($"1.2.3.4{Mask},5.6.7.8{Mask}");

        Assert.True(FirewallTools.RemoveExpiredIpAddresses(NullLogger.Instance, rule, ["1.2.3.4"]));

        Assert.Equal($"5.6.7.8{Mask}", rule.RemoteAddresses);
    }

    // Matching by substring removed 11.2.3.45 and 21.2.3.4 too when 1.2.3.4 expired (fixed 2026-11-15)
    [Fact]
    public void RemoveExpiredIpAddresses_AddressesContainingTheExpiredOne_StayWhitelisted()
    {
        INetFwRule rule = RuleWith($"11.2.3.45{Mask},1.2.3.4{Mask},21.2.3.4{Mask}");

        _ = FirewallTools.RemoveExpiredIpAddresses(NullLogger.Instance, rule, ["1.2.3.4"]);

        Assert.Equal($"11.2.3.45{Mask},21.2.3.4{Mask}", rule.RemoteAddresses);
    }

    [Fact]
    public void RemoveExpiredIpAddresses_SeveralExpired_RemovesThemAll()
    {
        INetFwRule rule = RuleWith($"1.2.3.4{Mask},5.6.7.8{Mask},9.9.9.9{Mask}");

        _ = FirewallTools.RemoveExpiredIpAddresses(NullLogger.Instance, rule, ["1.2.3.4", "9.9.9.9"]);

        Assert.Equal($"5.6.7.8{Mask}", rule.RemoteAddresses);
    }

    [Fact]
    public void RemoveExpiredIpAddresses_EntriesWithoutMaskOrWithSpaces_AreMatchedToo()
    {
        INetFwRule rule = RuleWith($"1.2.3.4, 5.6.7.8{Mask}");

        _ = FirewallTools.RemoveExpiredIpAddresses(NullLogger.Instance, rule, ["1.2.3.4"]);

        Assert.Equal($"5.6.7.8{Mask}", rule.RemoteAddresses);
    }

    // A rule's address list can't be empty, and "*" would let every address in
    [Fact]
    public void RemoveExpiredIpAddresses_LastAddress_LeavesTheLocalhostPlaceholder()
    {
        INetFwRule rule = RuleWith($"1.2.3.4{Mask}");

        _ = FirewallTools.RemoveExpiredIpAddresses(NullLogger.Instance, rule, ["1.2.3.4"]);

        Assert.Equal(FirewallConstants.DefaultRemoteAddress, rule.RemoteAddresses);
    }

    [Fact]
    public void RemoveExpiredIpAddresses_AddressNotInTheRule_KeepsTheOthers()
    {
        INetFwRule rule = RuleWith($"5.6.7.8{Mask}");

        _ = FirewallTools.RemoveExpiredIpAddresses(NullLogger.Instance, rule, ["1.2.3.4"]);

        Assert.Equal($"5.6.7.8{Mask}", rule.RemoteAddresses);
    }
    #endregion

    #region AddIpAddress
    [Fact]
    public void AddIpAddress_NewAddress_AppendsIt()
    {
        INetFwRule rule = RuleWith($"{FirewallConstants.DefaultRemoteAddress}{Mask}");

        Assert.True(FirewallTools.AddIpAddress(NullLogger.Instance, rule, "1.2.3.4"));

        Assert.Equal($"{FirewallConstants.DefaultRemoteAddress}{Mask},1.2.3.4", rule.RemoteAddresses);
    }

    [Theory]
    [InlineData($"1.2.3.4{Mask}")]
    [InlineData("1.2.3.4")]
    public void AddIpAddress_AddressAlreadyInTheRule_DoesNotRewriteTheRule(string existingEntry)
    {
        INetFwRule rule = RuleWith($"5.6.7.8{Mask},{existingEntry}");
        rule.ClearReceivedCalls();

        Assert.True(FirewallTools.AddIpAddress(NullLogger.Instance, rule, "1.2.3.4"));

        rule.DidNotReceive().RemoteAddresses = Arg.Any<string>();
    }

    // 11.2.3.45 in the rule doesn't mean 1.2.3.4 is
    [Fact]
    public void AddIpAddress_OnlyALongerAddressInTheRule_AddsIt()
    {
        INetFwRule rule = RuleWith($"11.2.3.45{Mask}");

        _ = FirewallTools.AddIpAddress(NullLogger.Instance, rule, "1.2.3.4");

        Assert.Equal($"11.2.3.45{Mask},1.2.3.4", rule.RemoteAddresses);
    }

    [Fact]
    public void AddIpAddress_RuleOpenToAnyAddress_ReplacesTheWildcard()
    {
        INetFwRule rule = RuleWith("*");

        _ = FirewallTools.AddIpAddress(NullLogger.Instance, rule, "1.2.3.4");

        Assert.Equal("1.2.3.4", rule.RemoteAddresses);
    }
    #endregion

    #region New rules
    [Theory]
    [InlineData(true, "RDP Whitelist TCP")]
    [InlineData(false, "[DEBUG] RDP Whitelist TCP")]
    public void WhitelistRuleName_ProductionOrNot_MarksOnlyTheDevelopmentRules(bool isProduction, string expected)
    {
        Assert.Equal(expected, FirewallTools.WhitelistRuleName(FirewallConstants.ruleNameTCP, isProduction));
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
