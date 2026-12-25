using System.Text.Json.Serialization;

namespace DatabaseORM.Communication.Resource;

public class LoggedInAccount
{
    public int AccountId { get; set; }
    public string UserName { get; set; } = null!;
    public List<string> Roles { get; set; } = null!;

    // Another one after each change of the password. Only for the login cookie
    [JsonIgnore]
    public string PasswordMark { get; set; } = "";
}
