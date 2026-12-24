namespace DatabaseORM.Communication.Resource;

public class PermittedIpAddressResource
{
    public string IpAddress { get; set; } = null!;

    // Of the account that allowed it
    public string UserName { get; set; } = null!;

    public DateTime ExpiresOnUtc { get; set; }
}
