using Backend.Communication.Internal;
using Backend.Constants;
using System.Globalization;
using System.Text.Json.Nodes;

namespace Backend.Tools;

public static class FfprobeTools
{
    public static List<string> GetProbeArguments(string filePath)
    {
        return
        [
            "-loglevel", "error",       // Writes only errors
            "-format_whitelist", MediaConstants.AllowedFormats,
            "-output_format", "json",
            "-show_entries", "format=duration:stream=index,width,height:stream_disposition=attached_pic:frame_side_data=rotation",
            "-read_intervals", "%+#1",  // Only the first frame, instead of every one
            filePath
        ];
    }

    public static MediaFacts ReadFacts(string probeJson, bool isVideo)
    {
        JsonNode? probe = JsonNode.Parse(probeJson);
        if (isVideo)
        {
            // ffprobe writes it as text
            string? length = (string?) probe?["format"]?["duration"];
            JsonNode? cover = probe?["streams"]?.AsArray().FirstOrDefault(stream => (int?) stream?["disposition"]?["attached_pic"] == 1);
            return new MediaFacts
            {
                LengthInSeconds = length is null ? null : double.Parse(length, CultureInfo.InvariantCulture),
                CoverStreamIndex = (int?) cover?["index"]
            };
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
