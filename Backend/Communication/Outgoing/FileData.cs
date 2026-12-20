namespace Backend.Communication.Outgoing;

public class FileData
{
    public string Name { get; set; } = null!;
    public string Extension { get; set; } = null!;
    public long SizeInBytes { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public string Identifier { get; set; } = null!;

    /// <summary>
    /// The path of the file directory it is in
    /// </summary>
    public string FileDirectoryPath { get; set; } = null!;
}
