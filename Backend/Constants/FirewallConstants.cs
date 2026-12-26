using System.Net;

namespace Backend.Constants;

public static class FirewallConstants
{
    // Home networks, the server itself (127), and what is no computer's address (0, and from 224 on)
    public static readonly IPNetwork[] NonPublicNetworks =
    [
        IPNetwork.Parse("0.0.0.0/8"),
        IPNetwork.Parse("10.0.0.0/8"),
        IPNetwork.Parse("127.0.0.0/8"),
        IPNetwork.Parse("172.16.0.0/12"),
        IPNetwork.Parse("192.168.0.0/16"),
        IPNetwork.Parse("224.0.0.0/3"),
    ];

    public static readonly TimeSpan ExpirationCheckInterval = TimeSpan.FromMinutes(5);
    public static readonly TimeSpan DevelopmentExpirationCheckInterval = TimeSpan.FromMinutes(1);
}
