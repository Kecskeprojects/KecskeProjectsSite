using Backend.Constants;
using System.ComponentModel.DataAnnotations;

namespace Backend.Communication.Incoming;

public class CredentialsData
{
    [Required]
    [Length(1, 200, ErrorMessage = "Username cannot be empty or over 200 characters!")]
    public string UserName { get; set; } = null!;

    [Required]
    [Length(12, 100, ErrorMessage = ErrorMessageConstants.PasswordLength)]
    public string Password { get; set; } = null!;
}
