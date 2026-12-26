using Backend.Constants;
using System.Net;
using System.Net.Sockets;

namespace Backend.Tools;

public static class StringTools
{
    // Only the form Windows Firewall accepts: .NET also reads others, such as "1.2.3.04", or "1" as 0.0.0.1
    public static bool ValidateIPv4(string ipString)
    {
        return IPAddress.TryParse(ipString, out IPAddress? address)
            && address.AddressFamily == AddressFamily.InterNetwork
            && address.ToString() == ipString;
    }

    public static bool IsPublicIPv4(string ipAddress)
    {
        IPAddress address = IPAddress.Parse(ipAddress);
        return !FirewallConstants.NonPublicNetworks.Any(network => network.Contains(address));
    }
}
