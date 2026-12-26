using Backend.Constants;
using System.ComponentModel.DataAnnotations;

namespace Backend.Communication.Incoming;

public class ChangePasswordData
{
    [Required]
    public string CurrentPasswordForChange { get; set; } = null!;

    [Required]
    [Length(12, 100, ErrorMessage = ErrorMessageConstants.PasswordLength)]
    public string NewPassword { get; set; } = null!;
}
