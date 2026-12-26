namespace Backend.Interface.SystemServices;

// An interface, so the tests never touch the real firewall
public interface IFirewallRuleService
{
    HashSet<string> GetConnectedRdpAddresses();

    // Both take all the addresses there are: one that isn't given loses its place in the rule
    void SetRDPWhitelist(List<string> ipAddresses);

    void SetBlockedAddresses(List<string> ipAddresses);
}
