namespace Backend.Communication.Outgoing;

public class FileDirectoryData
{
    public string Name { get; set; } = null!;
    public DateTime CreatedAtUtc { get; set; }

    /// <summary>
    /// Below the base file directory, with "/" separators
    /// </summary>
    public string Path { get; set; } = null!;

    /// <summary>
    /// Who it is shared with, if it is shared itself. Empty also when that is every account
    /// </summary>
    public List<string> Roles { get; set; } = [];

    /// <summary>
    /// The files and file directories directly in it that the account can see
    /// </summary>
    public int ItemCount { get; set; }
}
