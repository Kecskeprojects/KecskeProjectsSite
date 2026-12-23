using Backend.Communication.Internal;
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Backend.Tools;

// The arguments for ffprobe, and what its answer says of a video or a picture
public static class FfprobeTools
{
    public static List<string> GetProbeArguments(string filePath)
    {
        return
        [
            "-loglevel", "error",       // Writes only errors
            "-output_format", "json",
            "-show_format",             // Has a video's length
            "-show_streams",            // Have a picture's size
            "-show_frames",             // Have a picture's rotation
            "-read_intervals", "%+#1",  // Only the first frame, instead of every one
            filePath
        ];
    }

    /// <returns>A video's length, or a picture's size as it is shown</returns>
    /// <exception cref="JsonException">If it isn't JSON</exception>
    public static MediaFacts ReadFacts(string probeJson, bool isVideo)
    {
        JsonNode? probe = JsonNode.Parse(probeJson);
        if (isVideo)
        {
            // ffprobe writes it as text
            string? length = (string?) probe?["format"]?["duration"];
            return new MediaFacts { LengthInSeconds = length is null ? null : double.Parse(length, CultureInfo.InvariantCulture) };
        }

        JsonNode? picture = probe?["streams"]?.AsArray().FirstOrDefault();
        int? width = (int?) picture?["width"];
        int? height = (int?) picture?["height"];
        return IsSideways(probe)
            ? new MediaFacts { Width = height, Height = width }
            : new MediaFacts { Width = width, Height = height };
    }

    // A phone stores a portrait photo sideways, with a rotation to show it by
    private static bool IsSideways(JsonNode? probe)
    {
        JsonArray? sideData = probe?["frames"]?.AsArray().FirstOrDefault()?["side_data_list"]?.AsArray();
        return sideData?.Any(data => Math.Abs((int?) data?["rotation"] ?? 0) % 180 == 90) ?? false;
    }
}
