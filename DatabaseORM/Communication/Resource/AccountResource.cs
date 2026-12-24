using DatabaseORM.Enums;

namespace DatabaseORM.Communication.Resource;

public class AccountResource
{
    public int AccountId { get; set; }

    public string? UserName { get; set; }

    public RegistrationStatusEnum RegistrationStatus { get; set; }

    public string? RegistrationIpAddress { get; set; }

    public DateTime? LastLoginOnUtc { get; set; }

    public DateTime CreatedOnUtc { get; set; }

    public DateTime ModifiedOnUtc { get; set; }

    public List<string> Roles { get; set; } = [];
}
