using System;
using System.Collections.Generic;

namespace DatabaseORM.Model;

public partial class Account
{
    public int AccountId { get; set; }

    public byte[] Password { get; set; } = null!;

    public byte[] SecretKey { get; set; } = null!;

    public string UserName { get; set; } = null!;

    public byte RegistrationStatus { get; set; }

    public string? RegistrationIpAddress { get; set; }

    public DateTime? LastLoginOnUtc { get; set; }

    public DateTime CreatedOnUtc { get; set; }

    public DateTime ModifiedOnUtc { get; set; }

    public virtual ICollection<AccountRole> AccountRoles { get; set; } = new List<AccountRole>();

    public virtual ICollection<BlockedIpAddress> BlockedIpAddressBlockedByAccounts { get; set; } = new List<BlockedIpAddress>();

    public virtual ICollection<BlockedIpAddress> BlockedIpAddressRejectedAccounts { get; set; } = new List<BlockedIpAddress>();

    public virtual ICollection<PermittedIpAddress> PermittedIpAddresses { get; set; } = new List<PermittedIpAddress>();
}
