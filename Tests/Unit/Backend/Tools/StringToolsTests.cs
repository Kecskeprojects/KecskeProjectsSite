using Backend.Tools;

namespace Tests.Unit.Backend.Tools;

public class StringToolsTests
{
    [Theory]
    [InlineData("1.2.3.4")]
    [InlineData("0.0.0.0")]
    [InlineData("255.255.255.255")]
    [InlineData("192.168.10.100")]
    public void ValidateIPv4_PlainAddress_ReturnsTrue(string address)
    {
        Assert.True(StringTools.ValidateIPv4(address));
    }

    // Windows Firewall rejects all of them, but .NET reads some: leading zeros as octal, and one number as a whole address
    [Theory]
    [InlineData("01.2.3.4")]
    [InlineData("1.2.3.04")]
    [InlineData("00.0.0.0")]
    [InlineData("1.2.3.010")]
    [InlineData("0x1.2.3.4")]
    [InlineData("16909060")]
    [InlineData("+1.2.3.4")]
    [InlineData("-1.2.3.4")]
    [InlineData(" 1.2.3.4")]
    [InlineData("1.2.3.4 ")]
    [InlineData("1.2. 3.4")]
    public void ValidateIPv4_FormTheFirewallRejects_ReturnsFalse(string address)
    {
        Assert.False(StringTools.ValidateIPv4(address));
    }

    [Theory]
    [InlineData("")]
    [InlineData(" ")]
    [InlineData("256.1.1.1")]
    [InlineData("1.2.3")]
    [InlineData("1.2.3.4.5")]
    [InlineData("1..3.4")]
    [InlineData("1.2.3.")]
    [InlineData("a.b.c.d")]
    [InlineData("1,2.3.4")]
    [InlineData("1.2.3.4/32")]
    [InlineData("::1")]
    [InlineData("::ffff:1.2.3.4")]
    public void ValidateIPv4_NotAnIPv4Address_ReturnsFalse(string address)
    {
        Assert.False(StringTools.ValidateIPv4(address));
    }

    // The addresses at the edges of the networks
    [Theory]
    [InlineData("0.0.0.0", false)]
    [InlineData("1.0.0.0", true)]
    [InlineData("9.255.255.255", true)]
    [InlineData("10.0.0.0", false)]
    [InlineData("127.0.0.1", false)]
    [InlineData("172.15.255.255", true)]
    [InlineData("172.16.0.0", false)]
    [InlineData("172.31.255.255", false)]
    [InlineData("172.32.0.0", true)]
    [InlineData("192.167.255.255", true)]
    [InlineData("192.168.1.1", false)]
    [InlineData("223.255.255.255", true)]
    [InlineData("224.0.0.0", false)]
    [InlineData("255.255.255.255", false)]
    public void IsPublicIPv4_Address_IsTrueOnlyForOneOnTheInternet(string address, bool expected)
    {
        Assert.Equal(expected, StringTools.IsPublicIPv4(address));
    }
}
