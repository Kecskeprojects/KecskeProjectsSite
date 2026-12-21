namespace Backend.Constants;

public static class MediaConstants
{
    public const string FfmpegFileName = "ffmpeg.exe";
    public const string FfprobeFileName = "ffprobe.exe";

    // A file that keeps ffmpeg or ffprobe busy longer is taken for broken
    public static readonly TimeSpan ToolTimeout = TimeSpan.FromMinutes(1);

    // Twice the widest card, for sharp screens
    public const int ThumbnailWidth = 640;

    // A video's thumbnail is the frame at this part of its length, past a dark opening
    public const double ThumbnailPosition = 0.1;
}
