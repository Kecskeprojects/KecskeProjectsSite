using DatabaseORM.Communication.Resource;

namespace Backend.Communication.Outgoing;

public class RDPWhitelistData
{
    // The caller's, whether it is whitelisted or not
    public string OwnAddress { get; set; } = null!;

    public List<PermittedIpAddressResource> Addresses { get; set; } = [];
}
