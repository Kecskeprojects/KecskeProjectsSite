using Backend.Communication.Internal;
using Backend.Tools;
using System.Globalization;
using System.Text.Json;
using Tests.Common.Tools;

namespace Tests.Unit.Backend.Tools;

// The JSON is shaped as ffprobe 9.1 writes it, with only the fields read here
public class MediaToolsTests
{
    private const string FilePath = @"C:\Files\Videos\A movie.mp4";
    private const string ThumbnailPath = @"C:\Files\.thumbnails\abc.partial";

    [Theory]
    [InlineData(".mp4", true)]
    [InlineData(".MKV", true)]
    [InlineData(".jpg", true)]
    [InlineData(".HEIC", true)]
    [InlineData(".svg", false)]
    [InlineData(".mp3", false)]
    [InlineData(".txt", false)]
    [InlineData("", false)]
    public void HasThumbnail_Extension_IsTrueForVideosAndPictures(string extension, bool hasThumbnail)
    {
        Assert.Equal(hasThumbnail, MediaTools.HasThumbnail(extension));
    }

    [Fact]
    public void CacheName_AnyFile_StartsWithItsIdentifier()
    {
        using TemporaryDirectory directory = new();
        string path = directory.CreateFile(FileAttributes.Normal, new DateTime(2026, 12, 21, 10, 0, 0, DateTimeKind.Utc), "a.mp4");

        Assert.StartsWith(EncryptionTools.GetMD5HashHexString(path) + "-", MediaTools.CacheName(new FileInfo(path)));
    }

    [Fact]
    public void CacheName_FileChanged_Changes()
    {
        using TemporaryDirectory directory = new();
        string path = directory.CreateFile(FileAttributes.Normal, new DateTime(2026, 12, 21, 10, 0, 0, DateTimeKind.Utc), "a.mp4");
        string before = MediaTools.CacheName(new FileInfo(path));

        File.SetLastWriteTimeUtc(path, new DateTime(2026, 12, 21, 10, 0, 1, DateTimeKind.Utc));

        Assert.NotEqual(before, MediaTools.CacheName(new FileInfo(path)));
    }

    #region ThumbnailArguments
    [Fact]
    public void ThumbnailArguments_Video_SeeksToATenthOfItsLength()
    {
        List<string> arguments = MediaTools.ThumbnailArguments(FilePath, 3933.933333, ThumbnailPath);

        Assert.Equal("393.393", ValueAfter(arguments, "-ss"));
        Assert.True(arguments.IndexOf("-ss") < arguments.IndexOf("-i"), "Seeking before the input jumps to a key frame instead of decoding up to it.");
    }

    [Theory]
    [InlineData(null)]
    [InlineData(0.0)]
    public void ThumbnailArguments_NoLength_TakesTheFirstFrame(double? videoLengthInSeconds)
    {
        List<string> arguments = MediaTools.ThumbnailArguments(FilePath, videoLengthInSeconds, ThumbnailPath);

        Assert.DoesNotContain("-ss", arguments);
    }

    [Fact]
    public void ThumbnailArguments_AnyFile_WritesOneSmallJpegToTheThumbnailPath()
    {
        List<string> arguments = MediaTools.ThumbnailArguments(FilePath, 60, ThumbnailPath);

        Assert.Equal(FilePath, ValueAfter(arguments, "-i"));
        Assert.Equal("1", ValueAfter(arguments, "-frames:v"));
        Assert.Equal("scale='min(640,iw)':-2", ValueAfter(arguments, "-vf"));
        Assert.Equal("image2", ValueAfter(arguments, "-f"));
        Assert.Equal(ThumbnailPath, arguments[^1]);
    }

    // hu-HU writes a decimal comma, which ffmpeg would refuse
    [Fact]
    public void ThumbnailArguments_CultureWithADecimalComma_WritesAPoint()
    {
        CultureInfo original = CultureInfo.CurrentCulture;
        try
        {
            CultureInfo.CurrentCulture = CultureInfo.GetCultureInfo("hu-HU");

            Assert.Equal("1.5", ValueAfter(MediaTools.ThumbnailArguments(FilePath, 15, ThumbnailPath), "-ss"));
        }
        finally
        {
            CultureInfo.CurrentCulture = original;
        }
    }
    #endregion

    #region ReadFacts
    [Fact]
    public void ReadFacts_Video_ReadsItsLengthAndSize()
    {
        MediaFacts facts = MediaTools.ReadFacts(Probe(
            /*lang=json,strict*/ """{ "codec_type": "video", "width": 1920, "height": 1080, "disposition": { "attached_pic": 0 } }""",
            /*lang=json,strict*/ """{ "codec_type": "audio" }"""));

        Assert.Equal(3933.933333, facts.LengthInSeconds);
        Assert.Equal(1920, facts.Width);
        Assert.Equal(1080, facts.Height);
    }

    [Fact]
    public void ReadFacts_CoverBeforeTheVideo_ReadsTheVideosSize()
    {
        MediaFacts facts = MediaTools.ReadFacts(Probe(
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
        MediaFacts facts = MediaTools.ReadFacts(Probe(
            "{ \"codec_type\": \"video\", \"width\": 1920, \"height\": 1080, \"side_data_list\": [ { \"side_data_type\": \"Display Matrix\", \"rotation\": " + rotation + " } ] }"));

        Assert.Equal(1080, facts.Width);
        Assert.Equal(1920, facts.Height);
    }

    [Fact]
    public void ReadFacts_VideoTurnedUpsideDown_KeepsItsSize()
    {
        MediaFacts facts = MediaTools.ReadFacts(Probe(
            /*lang=json,strict*/ """{ "codec_type": "video", "width": 1920, "height": 1080, "side_data_list": [ { "rotation": 180 } ] }"""));

        Assert.Equal(1920, facts.Width);
        Assert.Equal(1080, facts.Height);
    }

    [Fact]
    public void ReadFacts_OnlyAudio_HasNoSize()
    {
        MediaFacts facts = MediaTools.ReadFacts(Probe(/*lang=json,strict*/ """{ "codec_type": "audio" }"""));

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
        MediaFacts facts = MediaTools.ReadFacts(probeJson);

        Assert.Null(facts.LengthInSeconds);
        Assert.Null(facts.Width);
        Assert.Null(facts.Height);
    }

    [Fact]
    public void ReadFacts_NotJson_Throws()
    {
        _ = Assert.ThrowsAny<JsonException>(() => MediaTools.ReadFacts("Invalid data found when processing input"));
    }
    #endregion

    [Fact]
    public void ProbeArguments_AnyFile_AsksForJsonOfTheFile()
    {
        List<string> arguments = MediaTools.ProbeArguments(FilePath);

        Assert.Equal("json", ValueAfter(arguments, "-print_format"));
        Assert.Equal(FilePath, arguments[^1]);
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
