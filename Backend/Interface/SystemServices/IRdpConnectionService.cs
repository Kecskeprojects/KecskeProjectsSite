namespace Backend.Interface.SystemServices;

/// <summary>
/// The addresses with an open RDP connection to this machine. RdpConnectionService reads them from Windows; the
/// interface lets the tests give their own.
/// </summary>
public interface IRdpConnectionService
{
    HashSet<string> GetConnectedAddresses();
}
