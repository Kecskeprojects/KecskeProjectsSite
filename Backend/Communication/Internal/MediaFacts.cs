namespace Backend.Communication.Internal;

// What ffprobe tells of a video or a picture
public class MediaFacts
{
    // A still picture has one too, which means nothing
    public double? LengthInSeconds { get; set; }

    // As it is shown, so a phone's portrait video is higher than wide
    public int? Width { get; set; }
    public int? Height { get; set; }
}
