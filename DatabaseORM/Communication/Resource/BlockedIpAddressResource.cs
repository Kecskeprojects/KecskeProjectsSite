namespace DatabaseORM.Communication.Resource;

public class BlockedIpAddressResource
{
    public string IpAddress { get; set; } = null!;

    // Of the admin who blocked it
    public string UserName { get; set; } = null!;

    // The rejected account that was registered from it, if any
    public int? RejectedAccountId { get; set; }

    public string? RejectedUserName { get; set; }

    public DateTime CreatedOnUtc { get; set; }
}
