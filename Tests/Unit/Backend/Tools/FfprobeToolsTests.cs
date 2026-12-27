using Backend.Communication.Internal;
using Backend.Constants;
using Backend.Tools;
using System.Text.Json;
using Tests.Common.Tools;

namespace Tests.Unit.Backend.Tools;

// The JSON is shaped as ffprobe 9.1 writes it, with only the fields read here
public class FfprobeToolsTests
{
    private const string FilePath = @"C:\Files\Videos\A movie.mp4";

    #region ReadFacts
    [Fact]
    public void ReadFacts_Video_ReadsItsLengthOnly()
    {
        MediaFacts facts = FfprobeTools.ReadFacts(
            /*lang=json,strict*/ """{ "streams": [ { "codec_type": "video", "width": 1920, "height": 1080 } ], "format": { "duration": "3933.933333" } }""",
            isVideo: true);

        Assert.Equal(3933.933333, facts.LengthInSeconds);
        Assert.Null(facts.Width);
        Assert.Null(facts.Height);
    }

    // As ffprobe describes a film with its poster inside: the cover is a video stream too
    [Theory]
    [InlineData(1, 1)]
    [InlineData(0, null)]
    public void ReadFacts_VideoWithASecondVideoStream_TakesItForTheCoverOnlyIfItIsOne(int isAttachedPicture, int? coverStreamIndex)
    {
        string film = /*lang=json,strict*/ """{ "index": 0, "width": 1920, "height": 1080, "disposition": { "attached_pic": 0 } }""";
        string second = "{ \"index\": 1, \"width\": 600, \"height\": 900, \"disposition\": { \"attached_pic\": " + isAttachedPicture + " } }";

        MediaFacts facts = FfprobeTools.ReadFacts($$"""{ "streams": [ {{film}}, {{second}} ], "format": { "duration": "60" } }""", isVideo: true);

        Assert.Equal(coverStreamIndex, facts.CoverStreamIndex);
        Assert.Equal(60, facts.LengthInSeconds);
    }

    [Fact]
    public void ReadFacts_Picture_ReadsItsSizeOnly()
    {
        MediaFacts facts = FfprobeTools.ReadFacts(PictureProbe(/*lang=json,strict*/ """{ "stream_index": 0 }"""), isVideo: false);

        Assert.Null(facts.LengthInSeconds);
        Assert.Equal(4032, facts.Width);
        Assert.Equal(3024, facts.Height);
    }

    // As ffprobe describes a phone's portrait photo
    [Theory]
    [InlineData(-90, true)]
    [InlineData(90, true)]
    [InlineData(270, true)]
    [InlineData(180, false)]
    public void ReadFacts_TurnedPicture_ReadsTheSizeItIsShownIn(int rotation, bool isSideways)
    {
        string frame = "{ \"side_data_list\": [ { \"side_data_type\": \"3x3 displaymatrix\", \"rotation\": " + rotation + " }, { \"side_data_type\": \"EXIF metadata\" } ] }";

        MediaFacts facts = FfprobeTools.ReadFacts(PictureProbe(frame), isVideo: false);

        Assert.Equal(isSideways ? 3024 : 4032, facts.Width);
        Assert.Equal(isSideways ? 4032 : 3024, facts.Height);
    }

    [Theory]
    [InlineData(/*lang=json,strict*/ "{}", true)]
    [InlineData(/*lang=json,strict*/ """{ "streams": [], "format": {} }""", true)]
    [InlineData(/*lang=json,strict*/ "{}", false)]
    [InlineData(/*lang=json,strict*/ """{ "frames": [], "streams": [], "format": {} }""", false)]
    public void ReadFacts_FactsMissing_LeavesThemOut(string probeJson, bool isVideo)
    {
        MediaFacts facts = FfprobeTools.ReadFacts(probeJson, isVideo);

        Assert.Null(facts.LengthInSeconds);
        Assert.Null(facts.Width);
        Assert.Null(facts.Height);
    }

    [Fact]
    public void ReadFacts_NotJson_Throws()
    {
        _ = Assert.ThrowsAny<JsonException>(() => FfprobeTools.ReadFacts("Invalid data found when processing input", isVideo: true));
    }
    #endregion

    [Fact]
    public void GetProbeArguments_AnyFile_AsksForJsonOfTheFile()
    {
        List<string> arguments = FfprobeTools.GetProbeArguments(FilePath);

        Assert.Equal("json", CommandLine.ValueAfter(arguments, "-output_format"));
        Assert.Equal(MediaConstants.AllowedFormats, CommandLine.ValueAfter(arguments, "-format_whitelist"));
        Assert.Equal(FilePath, arguments[^1]);
    }

    [Fact]
    public void GetProbeArguments_AnyFile_AsksForTheFactsOfItsFirstFrameOnly()
    {
        List<string> arguments = FfprobeTools.GetProbeArguments(FilePath);

        Assert.Equal("format=duration:stream=index,width,height:stream_disposition=attached_pic:frame_side_data=rotation", CommandLine.ValueAfter(arguments, "-show_entries"));
        Assert.Equal("%+#1", CommandLine.ValueAfter(arguments, "-read_intervals"));
    }

    // A picture has a length too, which means nothing
    private static string PictureProbe(string frame)
    {
        return $$"""{ "frames": [ {{frame}} ], "streams": [ { "codec_type": "video", "width": 4032, "height": 3024 } ], "format": { "duration": "0.040000" } }""";
    }
}
