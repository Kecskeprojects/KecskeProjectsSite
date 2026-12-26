namespace Backend.Communication.Incoming;

public class SaveFileDirectoryRowData
{
    // The form sends none if no role is switched on
    public List<string> Roles { get; set; } = [];
}
