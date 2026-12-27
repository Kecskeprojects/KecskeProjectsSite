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

    // Before the input, so ffmpeg jumps there. A picture has no length, and only one frame
    private static List<string> GetSeekArguments(MediaFacts facts)
    {
        if (facts.CoverStreamIndex is not null)
        {
            // ffmpeg gives a cover only after it has read on to the end of the film, so it starts there
            return ["-sseof", "-1", "-noaccurate_seek"];
        }

        if (facts.LengthInSeconds is null)
        {
            return [];
        }

        List<string> arguments =
        [
            "-skip_frame", "nokey",     // Decodes only the key frames
            "-t", MediaConstants.ThumbnailSearchLengthInSeconds.ToString(CultureInfo.InvariantCulture)
        ];
        if (facts.LengthInSeconds > MediaConstants.ThumbnailPositionInSeconds)
        {
            // Starts at the key frame before the position
            arguments.AddRange(["-ss", MediaConstants.ThumbnailPositionInSeconds.ToString(CultureInfo.InvariantCulture), "-noaccurate_seek"]);
        }

        return arguments;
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
            string scale = string.Create(CultureInfo.InvariantCulture, $"scale='min({MediaConstants.ThumbnailWidth},iw)':-2");
            return facts.LengthInSeconds is null
                ? scale
                : string.Create(CultureInfo.InvariantCulture, $"{scale}:out_range=full,format=yuv420p,signalstats,metadata=select:key=lavfi.signalstats.YAVG:value={MediaConstants.MinThumbnailBrightness}:function=greater");
        }

        // The whole cover over a blurred one that fills the thumbnail, as the site would cut an upright poster
        string size = string.Create(CultureInfo.InvariantCulture, $"{MediaConstants.ThumbnailWidth}:{MediaConstants.CoverThumbnailHeight}");
        return "setpts=0,split[a][b];"  // Its time is before the start, so it would be dropped
            + $"[a]scale={size}:force_original_aspect_ratio=increase,crop={size},boxblur=24[back];"
            + $"[b]scale={size}:force_original_aspect_ratio=decrease[front];"
            + "[back][front]overlay=(W-w)/2:(H-h)/2";
    }
}
