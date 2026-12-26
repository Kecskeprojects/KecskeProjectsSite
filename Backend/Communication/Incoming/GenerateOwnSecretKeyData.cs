using System.ComponentModel.DataAnnotations;

namespace Backend.Communication.Incoming;

public class GenerateOwnSecretKeyData
{
    [Required]
    public string CurrentPasswordForSecretKey { get; set; } = null!;
}
