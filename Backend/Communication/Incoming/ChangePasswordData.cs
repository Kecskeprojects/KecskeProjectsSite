using System.ComponentModel.DataAnnotations;

namespace Backend.Communication.Incoming;

public class ChangePasswordData
{
    [Required]
    public string CurrentPassword { get; set; } = null!;

    [Required]
    [Length(6, 100, ErrorMessage = "Password has to be between 6-100 characters!")]
    public string NewPassword { get; set; } = null!;
}
