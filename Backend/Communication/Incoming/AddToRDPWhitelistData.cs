using System.ComponentModel.DataAnnotations;

namespace Backend.Communication.Incoming;

public class AddToRDPWhitelistData
{
    // Without one, the address the request comes from
    public string? Address { get; set; }

    [Required]
    public string CurrentPassword { get; set; } = null!;
}
