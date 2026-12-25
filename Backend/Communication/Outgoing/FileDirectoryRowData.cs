namespace Backend.Communication.Outgoing;

public class FileDirectoryRowData
{
    // Relative to the base file directory, with "/" separators
    public string Path { get; set; } = null!;

    // Empty when every account gets in
    public List<string> Roles { get; set; } = [];

    // Such as after its file directory was renamed on the drive
    public bool IsMissing { get; set; }
}
