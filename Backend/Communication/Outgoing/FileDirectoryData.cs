namespace Backend.Communication.Outgoing;

public class FileDirectoryData
{
    public string Name { get; set; } = null!;
    public DateTime CreatedAtUtc { get; set; }

    // Relative to the base file directory, with "/" separators
    public string Path { get; set; } = null!;

    // Its own row's: empty without one, or when every account gets in. Null unless an admin asks
    public List<string>? Roles { get; set; }

    // Only what the account can see
    public int ItemCount { get; set; }
}
