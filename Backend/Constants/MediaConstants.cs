namespace Backend.Constants;

public static class MediaConstants
{
    public const string FfmpegFileName = "ffmpeg.exe";
    public const string FfprobeFileName = "ffprobe.exe";

    // A file that keeps ffmpeg or ffprobe busy longer is taken for broken
    public static readonly TimeSpan ToolTimeout = TimeSpan.FromSeconds(20);

    // Twice the widest card, for sharp screens
    public const int ThumbnailWidth = 640;

    // Of one made of a cover: 16:9, as the site shows every thumbnail
    public const int CoverThumbnailHeight = 360;

    // ffmpeg's scale for JPEGs: 2 is the best, 31 the worst
    public const int ThumbnailQuality = 4;

    // A changed file, which is rare, keeps its old thumbnail in the browser until then
    public static readonly TimeSpan ThumbnailBrowserCacheAge = TimeSpan.FromDays(3);

    // A video's thumbnail is the frame at this part of its length, past a dark opening
    public const double ThumbnailPosition = 0.1;

    public const string ThumbnailDirectoryName = ".thumbnails";

    public const string ThumbnailExtension = ".jpg";
    public const string MediaFactsExtension = ".json";
    public const string UnfinishedThumbnailExtension = ".tmp";

    // Windows allows 255 characters, so a file with a longer name than this has no room for the extensions above
    public const int MaxThumbnailFileNameLength = 250;

    // As the frontend's FileTypes
    public static readonly string[] VideoExtensions =
    [
        ".mp4", ".mkv", ".avi", ".mov", ".webm", ".m4v", ".wmv", ".mpg", ".mpeg", ".ts", ".m2ts", ".flv"
    ];

    // As the frontend's FileTypes, without .svg, which ffmpeg can't read
    public static readonly string[] PictureExtensions =
    [
        ".jpg", ".jpeg", ".png", ".gif", ".webp", ".avif", ".heic", ".bmp", ".tif", ".tiff"
    ];

    // ffmpeg's names for the formats of these extensions. It goes by a file's content, and a playlist would open other files
    public const string AllowedFormats =
        "mov,matroska,avi,asf,mpeg,mpegvideo,mpegts,flv,image2,jpeg_pipe,png_pipe,gif,webp_pipe,bmp_pipe,tiff_pipe";
}
