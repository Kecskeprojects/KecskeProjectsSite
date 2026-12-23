namespace Backend.Communication.Outgoing;

public class FileData
{
    public string Name { get; set; } = null!;
    public string Extension { get; set; } = null!;
    public long SizeInBytes { get; set; }
    public DateTime CreatedAtUtc { get; set; }

    public string FileDirectoryPath { get; set; } = null!;

    // Only a video's, and only once its thumbnail was asked for
    public double? LengthInSeconds { get; set; }

    // Only a picture's, and only once its thumbnail was asked for
    public int? Width { get; set; }
    public int? Height { get; set; }

    // Also before it is made, as the request for it makes it
    public bool HasThumbnail { get; set; }
}
