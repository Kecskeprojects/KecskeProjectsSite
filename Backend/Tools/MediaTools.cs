using Backend.Communication.Internal;
using Backend.Constants;
using System.Globalization;
using System.Text.Json;

namespace Backend.Tools;

// Which files have thumbnails, the arguments for ffmpeg and ffprobe, and what ffprobe's answer says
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

    // A file's format and streams, as JSON
    public static List<string> ProbeArguments(string filePath)
    {
        return ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", filePath];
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

    /// <exception cref="JsonException">If it isn't JSON</exception>
    public static MediaFacts ReadFacts(string probeJson)
    {
        using JsonDocument document = JsonDocument.Parse(probeJson);
        JsonElement root = document.RootElement;
        JsonElement? picture = GetPictureStream(root);
        int? width = picture is null ? null : GetInt(picture.Value, "width");
        int? height = picture is null ? null : GetInt(picture.Value, "height");
        bool isSideways = picture is not null && IsSideways(picture.Value);

        return new MediaFacts
        {
            LengthInSeconds = root.TryGetProperty("format", out JsonElement format) ? GetDouble(format, "duration") : null,
            Width = isSideways ? height : width,
            Height = isSideways ? width : height
        };
    }

    // The first video stream that isn't an attached picture, such as a cover
    private static JsonElement? GetPictureStream(JsonElement root)
    {
        if (!root.TryGetProperty("streams", out JsonElement streams) || streams.ValueKind != JsonValueKind.Array)
        {
            return null;
        }

        foreach (JsonElement stream in streams.EnumerateArray())
        {
            bool isVideo = stream.TryGetProperty("codec_type", out JsonElement type) && type.ValueEquals("video");
            bool isAttached = stream.TryGetProperty("disposition", out JsonElement disposition) && GetInt(disposition, "attached_pic") == 1;
            if (isVideo && !isAttached)
            {
                return stream;
            }
        }

        return null;
    }

    // A phone stores a portrait video sideways, with a rotation to show it by
    private static bool IsSideways(JsonElement stream)
    {
        return stream.TryGetProperty("side_data_list", out JsonElement sideData)
            && sideData.ValueKind == JsonValueKind.Array
            && sideData.EnumerateArray().Any(data => GetDouble(data, "rotation") is double degrees && Math.Abs(degrees) % 180 == 90);
    }

    private static int? GetInt(JsonElement element, string name)
    {
        return element.TryGetProperty(name, out JsonElement value) && value.ValueKind == JsonValueKind.Number && value.TryGetInt32(out int number)
            ? number
            : null;
    }

    // ffprobe writes some numbers as text
    private static double? GetDouble(JsonElement element, string name)
    {
        if (!element.TryGetProperty(name, out JsonElement value))
        {
            return null;
        }

        if (value.ValueKind == JsonValueKind.Number)
        {
            return value.GetDouble();
        }

        return value.ValueKind == JsonValueKind.String && double.TryParse(value.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out double number)
            ? number
            : null;
    }
}
