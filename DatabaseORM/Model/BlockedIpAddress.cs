using System;
using System.Collections.Generic;

namespace DatabaseORM.Model;

public partial class BlockedIpAddress
{
    public int BlockedIpAddressId { get; set; }

    public string IpAddress { get; set; } = null!;

    public int BlockedByAccountId { get; set; }

    public int? RejectedAccountId { get; set; }

    public DateTime CreatedOnUtc { get; set; }

    public virtual Account BlockedByAccount { get; set; } = null!;

    public virtual Account? RejectedAccount { get; set; }
}
