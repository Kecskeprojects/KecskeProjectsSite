namespace Backend.Constants;

public static class MediaConstants
{
    public const string FfmpegFileName = "ffmpeg.exe";
    public const string FfprobeFileName = "ffprobe.exe";

    // A file that keeps ffmpeg or ffprobe busy longer is taken for broken
    public static readonly TimeSpan ToolTimeout = TimeSpan.FromMinutes(1);

    // Twice the widest card, for sharp screens
    public const int ThumbnailWidth = 640;

    // ffmpeg's scale for JPEGs: 2 is the best, 31 the worst
    public const int ThumbnailQuality = 4;

    // A browser shows the thumbnails it has this long without asking again. A changed file, which is rare, keeps its old one until then
    public static readonly TimeSpan ThumbnailBrowserCacheAge = TimeSpan.FromDays(14);

    // A video's thumbnail is the frame at this part of its length, past a dark opening
    public const double ThumbnailPosition = 0.1;

    // Hidden, at the root of the base file directory, where no row makes it accessible
    public const string ThumbnailDirectoryName = ".thumbnails";

    // Each completes a file's cache name in the thumbnail folder; ffmpeg writes the unfinished one
    public const string ThumbnailExtension = ".jpg";
    public const string MediaFactsExtension = ".json";
    public const string UnfinishedThumbnailExtension = ".tmp";

    // ffmpeg and ffprobe pairs at once; a pair takes up to half a second on the dev PC
    public const int MaxRunningThumbnailJobs = 2;

    public static readonly TimeSpan ThumbnailCleanupInterval = TimeSpan.FromDays(1);

    // The cleanup leaves younger ones alone: a job may be writing them, or their file changed while it looked
    public static readonly TimeSpan OrphanedThumbnailAge = TimeSpan.FromHours(1);

    // As the frontend's FileTypes
    public static readonly HashSet<string> VideoExtensions =
    [
        with(StringComparer.OrdinalIgnoreCase),
        ".mp4", ".mkv", ".avi", ".mov", ".webm", ".m4v", ".wmv", ".mpg", ".mpeg", ".ts", ".m2ts", ".flv"
    ];

    // As the frontend's FileTypes, without .svg, which ffmpeg can't read
    public static readonly HashSet<string> PictureExtensions =
    [
        with(StringComparer.OrdinalIgnoreCase),
        ".jpg", ".jpeg", ".png", ".gif", ".webp", ".avif", ".heic", ".bmp", ".tif", ".tiff"
    ];
}
