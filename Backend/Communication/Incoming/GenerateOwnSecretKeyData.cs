using System.ComponentModel.DataAnnotations;

namespace Backend.Communication.Incoming;

public class GenerateOwnSecretKeyData
{
    [Required]
    public string Password { get; set; } = null!;
}
