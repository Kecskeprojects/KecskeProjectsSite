using Backend.Constants;
using System.Globalization;

namespace Backend.Tools;

// Which files have thumbnails, how their files in the thumbnail folder are named, and the arguments for ffmpeg
public static class MediaTools
{
    public static bool HasThumbnail(string extension)
    {
        return IsVideo(extension) || MediaConstants.PictureExtensions.Contains(extension);
    }

    public static bool IsVideo(string extension)
    {
        return MediaConstants.VideoExtensions.Contains(extension);
    }

    // A file's thumbnail and facts are named by its identifier and last write time, so a changed file gets new ones
    public static string CacheName(FileInfo file)
    {
        return string.Create(CultureInfo.InvariantCulture, $"{EncryptionTools.GetMD5HashHexString(file.FullName)}-{file.LastWriteTimeUtc.Ticks}");
    }

    // One frame as a JPEG, at most ThumbnailWidth wide: a video's at ThumbnailPosition of its length, else the first. A picture
    // has no length to give: seeking into its 0.04 seconds skips its only frame. The format is given, because the thumbnail's
    // name may not end in .jpg
    public static List<string> ThumbnailArguments(string filePath, double? videoLengthInSeconds, string thumbnailPath)
    {
        List<string> arguments = ["-v", "error", "-nostdin", "-y"];
        if (videoLengthInSeconds > 0)
        {
            arguments.AddRange(["-ss", (videoLengthInSeconds.Value * MediaConstants.ThumbnailPosition).ToString("0.###", CultureInfo.InvariantCulture)]);
        }

        string scale = string.Create(CultureInfo.InvariantCulture, $"scale='min({MediaConstants.ThumbnailWidth},iw)':-2");
        arguments.AddRange(["-i", filePath, "-frames:v", "1", "-vf", scale, "-q:v", "4", "-f", "image2", "-update", "1", thumbnailPath]);
        return arguments;
    }
}
