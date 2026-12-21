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

    /// <summary>
    /// A video's, once its thumbnail was asked for
    /// </summary>
    public double? LengthInSeconds { get; set; }

    /// <summary>
    /// A video's or a picture's, as it is shown, once its thumbnail was asked for
    /// </summary>
    public int? Width { get; set; }
    public int? Height { get; set; }

    /// <summary>
    /// Whether GetThumbnail may have one: it is a video or a picture, and ffmpeg didn't fail on it
    /// </summary>
    public bool HasThumbnail { get; set; }
}
