namespace Backend.Communication.Internal;

// What ffprobe tells of a video or a picture, and whether ffmpeg made its thumbnail
public class MediaFacts
{
    // The file's when they were made: if it has another now, it changed since, and they are made again
    public DateTime LastWriteTimeUtc { get; set; }

    public bool HasThumbnail { get; set; }

    // A still picture has one too, which means nothing
    public double? LengthInSeconds { get; set; }

    // As it is shown, so a phone's portrait video is higher than wide
    public int? Width { get; set; }
    public int? Height { get; set; }
}
