using System.ComponentModel.DataAnnotations;

namespace Backend.Communication.Incoming;

public class RegisterData : CredentialsData
{
    [Required]
    public string RegistrationCode { get; set; } = null!;
}
