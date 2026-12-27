namespace Backend.Communication.Internal;

// What ffprobe tells of a video or a picture, and whether ffmpeg made its thumbnail
public class MediaFacts
{
    // The file's when they were made: if it has another now, they are made again
    public DateTime LastWriteTimeUtc { get; set; }

    public bool HasThumbnail { get; set; }

    public double? LengthInSeconds { get; set; }

    // The picture stored in a video, such as a film's poster, which its thumbnail is made of
    public int? CoverStreamIndex { get; set; }

    // As the picture is shown, so a phone's portrait photo is higher than wide
    public int? Width { get; set; }
    public int? Height { get; set; }
}
