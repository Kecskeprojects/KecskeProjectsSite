using DatabaseORM.Enums;

namespace Backend.Communication.Incoming;

public class UpdateAccountData
{
    public RegistrationStatusEnum RegistrationStatus { get; set; }

    // The form sends none if no role is switched on
    public List<string> Roles { get; set; } = [];
}
