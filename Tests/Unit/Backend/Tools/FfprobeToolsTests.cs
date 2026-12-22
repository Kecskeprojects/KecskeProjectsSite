using Backend.Communication.Internal;
using Backend.Tools;
using System.Text.Json;

namespace Tests.Unit.Backend.Tools;

// The JSON is shaped as ffprobe 9.1 writes it, with only the fields read here
public class FfprobeToolsTests
{
    private const string FilePath = @"C:\Files\Videos\A movie.mp4";

    #region ReadFacts
    [Fact]
    public void ReadFacts_Video_ReadsItsLengthAndSize()
    {
        MediaFacts facts = FfprobeTools.ReadFacts(Probe(
            /*lang=json,strict*/ """{ "codec_type": "video", "width": 1920, "height": 1080, "disposition": { "attached_pic": 0 } }""",
            /*lang=json,strict*/ """{ "codec_type": "audio" }"""));

        Assert.Equal(3933.933333, facts.LengthInSeconds);
        Assert.Equal(1920, facts.Width);
        Assert.Equal(1080, facts.Height);
    }

    [Fact]
    public void ReadFacts_CoverBeforeTheVideo_ReadsTheVideosSize()
    {
        MediaFacts facts = FfprobeTools.ReadFacts(Probe(
            /*lang=json,strict*/ """{ "codec_type": "video", "width": 600, "height": 600, "disposition": { "attached_pic": 1 } }""",
            /*lang=json,strict*/ """{ "codec_type": "video", "width": 1280, "height": 720, "disposition": { "attached_pic": 0 } }"""));

        Assert.Equal(1280, facts.Width);
        Assert.Equal(720, facts.Height);
    }

    [Theory]
    [InlineData(-90)]
    [InlineData(90)]
    [InlineData(270)]
    public void ReadFacts_VideoTurnedSideways_SwapsItsSize(int rotation)
    {
        MediaFacts facts = FfprobeTools.ReadFacts(Probe(
            "{ \"codec_type\": \"video\", \"width\": 1920, \"height\": 1080, \"side_data_list\": [ { \"side_data_type\": \"Display Matrix\", \"rotation\": " + rotation + " } ] }"));

        Assert.Equal(1080, facts.Width);
        Assert.Equal(1920, facts.Height);
    }

    [Fact]
    public void ReadFacts_VideoTurnedUpsideDown_KeepsItsSize()
    {
        MediaFacts facts = FfprobeTools.ReadFacts(Probe(
            /*lang=json,strict*/ """{ "codec_type": "video", "width": 1920, "height": 1080, "side_data_list": [ { "rotation": 180 } ] }"""));

        Assert.Equal(1920, facts.Width);
        Assert.Equal(1080, facts.Height);
    }

    [Fact]
    public void ReadFacts_PhotoTurnedSidewaysOnItsFrame_SwapsItsSize()
    {
        MediaFacts facts = FfprobeTools.ReadFacts(/*lang=json,strict*/ """
            {
                "frames": [ { "media_type": "video", "stream_index": 0, "side_data_list": [ { "side_data_type": "3x3 displaymatrix", "rotation": -90 }, { "side_data_type": "EXIF metadata" } ] } ],
                "streams": [ { "index": 0, "codec_type": "video", "width": 4032, "height": 3024 } ],
                "format": { "format_name": "image2" }
            }
            """);

        Assert.Equal(3024, facts.Width);
        Assert.Equal(4032, facts.Height);
    }

    [Fact]
    public void ReadFacts_FrameOfAnotherStreamTurnedSideways_KeepsItsSize()
    {
        MediaFacts facts = FfprobeTools.ReadFacts(/*lang=json,strict*/ """
            {
                "frames": [ { "stream_index": 1, "side_data_list": [ { "rotation": 90 } ] } ],
                "streams": [ { "index": 0, "codec_type": "video", "width": 1920, "height": 1080 }, { "index": 1, "codec_type": "audio" } ]
            }
            """);

        Assert.Equal(1920, facts.Width);
        Assert.Equal(1080, facts.Height);
    }

    [Fact]
    public void ReadFacts_OnlyAudio_HasNoSize()
    {
        MediaFacts facts = FfprobeTools.ReadFacts(Probe(/*lang=json,strict*/ """{ "codec_type": "audio" }"""));

        Assert.Equal(3933.933333, facts.LengthInSeconds);
        Assert.Null(facts.Width);
        Assert.Null(facts.Height);
    }

    [Theory]
    [InlineData(/*lang=json,strict*/ "{}")]
    [InlineData(/*lang=json,strict*/ """{ "streams": [], "format": {} }""")]
    [InlineData(/*lang=json,strict*/ """{ "streams": [ { "codec_type": "video" } ], "format": { "duration": "N/A" } }""")]
    public void ReadFacts_FactsMissing_LeavesThemOut(string probeJson)
    {
        MediaFacts facts = FfprobeTools.ReadFacts(probeJson);

        Assert.Null(facts.LengthInSeconds);
        Assert.Null(facts.Width);
        Assert.Null(facts.Height);
    }

    [Fact]
    public void ReadFacts_NotJson_Throws()
    {
        _ = Assert.ThrowsAny<JsonException>(() => FfprobeTools.ReadFacts("Invalid data found when processing input"));
    }
    #endregion

    [Fact]
    public void ProbeArguments_AnyFile_AsksForJsonOfTheFile()
    {
        List<string> arguments = FfprobeTools.ProbeArguments(FilePath);

        Assert.Equal("json", ValueAfter(arguments, "-output_format"));
        Assert.Equal(FilePath, arguments[^1]);
    }

    [Fact]
    public void ProbeArguments_AnyFile_AsksForItsFirstFrameOnly()
    {
        List<string> arguments = FfprobeTools.ProbeArguments(FilePath);

        Assert.Contains("-show_frames", arguments);
        Assert.Equal("%+#1", ValueAfter(arguments, "-read_intervals"));
    }

    private static string ValueAfter(List<string> arguments, string option)
    {
        return arguments[arguments.IndexOf(option) + 1];
    }

    private static string Probe(params string[] streams)
    {
        return $$"""{ "streams": [ {{string.Join(", ", streams)}} ], "format": { "format_name": "mov,mp4,m4a,3gp,3g2,mj2", "duration": "3933.933333" } }""";
    }
}
