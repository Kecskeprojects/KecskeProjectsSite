using Backend.Communication.Internal;
using System.Globalization;
using System.Text.Json;

namespace Backend.Tools;

// The arguments for ffprobe, and what its answer says of a video or a picture
public static class FfprobeTools
{
    // A file's format and streams, as JSON
    public static List<string> ProbeArguments(string filePath)
    {
        return ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", filePath];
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

    // The stream of what the file shows, a video's or a picture's. A video file can also carry a cover, such as a poster, which
    // ffprobe lists as one more video stream, with its own size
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
