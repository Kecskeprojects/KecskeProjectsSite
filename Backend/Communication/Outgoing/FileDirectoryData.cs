namespace Backend.Communication.Outgoing;

public class FileDirectoryData
{
    public string Name { get; set; } = null!;
    public DateTime CreatedAtUtc { get; set; }
    public string? SubPath { get; set; }
}
