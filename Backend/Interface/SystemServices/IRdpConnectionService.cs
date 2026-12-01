namespace Backend.Interface.SystemServices;

/// <summary>
/// The addresses with an open RDP connection to this machine, behind an interface so the tests can give their own
/// </summary>
public interface IRdpConnectionService
{
    HashSet<string> GetConnectedAddresses();
}
