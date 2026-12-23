using Backend.Constants;
using System.Globalization;

namespace Backend.Tools;

// Which files have thumbnails, and the arguments for ffmpeg
public static class MediaTools
{
    public static bool HasThumbnail(string extension)
    {
        return IsVideo(extension) || MediaConstants.PictureExtensions.Contains(extension, StringComparer.OrdinalIgnoreCase);
    }

    public static bool IsVideo(string extension)
    {
        return MediaConstants.VideoExtensions.Contains(extension, StringComparer.OrdinalIgnoreCase);
    }

    // A video's frame at ThumbnailPosition of its length, or a picture's only one
    public static List<string> GetThumbnailArguments(string filePath, double? videoLengthInSeconds, string thumbnailPath)
    {
        string scale = string.Create(CultureInfo.InvariantCulture, $"scale='min({MediaConstants.ThumbnailWidth},iw)':-2");
        string quality = MediaConstants.ThumbnailQuality.ToString(CultureInfo.InvariantCulture);

        return
        [
            "-loglevel", "error",   // Writes only errors
            "-nostdin",             // Never waits for a key press
            "-y",                   // Overwrites what a stopped job left
            .. GetSeekArguments(videoLengthInSeconds),
            "-i", filePath,
            "-frames:v", "1",       // Takes one frame
            "-filter:v", scale,     // At most ThumbnailWidth wide, the height in proportion, and even
            "-qscale:v", quality,
            "-f", "mjpeg",          // Writes a JPEG, whatever the thumbnail's name ends in
            thumbnailPath
        ];
    }

    // Goes before the input, so ffmpeg jumps there instead of reading up to it. Nothing for a picture: seeking into its 0.04
    // seconds skips its only frame
    private static List<string> GetSeekArguments(double? videoLengthInSeconds)
    {
        return videoLengthInSeconds > 0
            ? ["-ss", (videoLengthInSeconds.Value * MediaConstants.ThumbnailPosition).ToString("0.###", CultureInfo.InvariantCulture)]
            : [];
    }
}
