using Backend.Communication.Internal;
using Backend.Constants;
using System.Globalization;

namespace Backend.Tools;

public static class MediaTools
{
    // ffmpeg takes a picture with a % in its name for a numbered series of them
    public static bool HasThumbnail(string fileName)
    {
        string extension = Path.GetExtension(fileName);
        return IsVideo(extension)
            || (MediaConstants.PictureExtensions.Contains(extension, StringComparer.OrdinalIgnoreCase) && !fileName.Contains('%'));
    }

    public static bool IsVideo(string extension)
    {
        return MediaConstants.VideoExtensions.Contains(extension, StringComparer.OrdinalIgnoreCase);
    }

    public static List<string> GetThumbnailArguments(string filePath, MediaFacts facts, string thumbnailPath)
    {
        string quality = MediaConstants.ThumbnailQuality.ToString(CultureInfo.InvariantCulture);

        return
        [
            "-loglevel", "error",   // Writes only errors
            "-nostdin",             // Never waits for a key press
            "-y",                   // Overwrites what a stopped job left
            .. GetSeekArguments(facts),
            "-format_whitelist", MediaConstants.AllowedFormats,
            "-i", filePath,
            .. GetCoverArguments(facts),
            "-frames:v", "1",       // Takes one frame
            "-filter:v", GetFilter(facts),
            "-qscale:v", quality,
            "-f", "mjpeg",          // Writes a JPEG, whatever the thumbnail's name ends in
            thumbnailPath
        ];
    }

    // Before the input, so ffmpeg jumps there. Not for a picture or a cover: seeking skips its only frame
    private static List<string> GetSeekArguments(MediaFacts facts)
    {
        return facts.LengthInSeconds > 0 && facts.CoverStreamIndex is null
            ? ["-ss", (facts.LengthInSeconds.Value * MediaConstants.ThumbnailPosition).ToString("0.###", CultureInfo.InvariantCulture)]
            : [];
    }

    // Without it, ffmpeg takes the film
    private static List<string> GetCoverArguments(MediaFacts facts)
    {
        return facts.CoverStreamIndex is null
            ? []
            : ["-map", string.Create(CultureInfo.InvariantCulture, $"0:{facts.CoverStreamIndex}")];
    }

    private static string GetFilter(MediaFacts facts)
    {
        // At most ThumbnailWidth wide, the height in proportion, and even
        if (facts.CoverStreamIndex is null)
        {
            return string.Create(CultureInfo.InvariantCulture, $"scale='min({MediaConstants.ThumbnailWidth},iw)':-2");
        }

        // The whole cover over a blurred one that fills the thumbnail, as the site would cut an upright poster
        string size = string.Create(CultureInfo.InvariantCulture, $"{MediaConstants.ThumbnailWidth}:{MediaConstants.CoverThumbnailHeight}");
        return "split[a][b];"
            + $"[a]scale={size}:force_original_aspect_ratio=increase,crop={size},boxblur=24[back];"
            + $"[b]scale={size}:force_original_aspect_ratio=decrease[front];"
            + "[back][front]overlay=(W-w)/2:(H-h)/2";
    }
}
