using Backend.Constants;
using Backend.Tools;
using Microsoft.Extensions.Logging.Abstractions;
using NetFwTypeLib;
using NSubstitute;
using System.Runtime.Versioning;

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

    private static INetFwRule RuleWith(string remoteAddresses)
    {
        INetFwRule rule = Substitute.For<INetFwRule>();
        rule.RemoteAddresses = remoteAddresses;
        return rule;
    }
}
