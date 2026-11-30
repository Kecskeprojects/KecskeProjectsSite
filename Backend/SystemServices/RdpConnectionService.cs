using Backend.Interface.SystemServices;
using Backend.Tools;
using System.Net.NetworkInformation;

namespace Backend.SystemServices;

// The machine's open TCP connections, read from Windows; FirewallTools picks the RDP ones
public class RdpConnectionService : IRdpConnectionService
{
    public HashSet<string> GetConnectedAddresses()
    {
        return FirewallTools.GetConnectedRdpAddresses(IPGlobalProperties.GetIPGlobalProperties().GetActiveTcpConnections());
    }
}
