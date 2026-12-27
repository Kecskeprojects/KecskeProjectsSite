using Backend.Communication.Internal;
using Backend.Constants;
using Backend.Tools;
using Tests.Common.Tools;

namespace Tests.Unit.Backend.Tools;

public class MediaToolsTests
{
    private const string FilePath = @"C:\Files\Videos\A movie.mp4";
    private const string ThumbnailPath = @"C:\Files\.thumbnails\Videos\A movie.mp4.tmp";

    [Theory]
    [InlineData("a.mp4", true)]
    [InlineData("a.MKV", true)]
    [InlineData("a.jpg", true)]
    [InlineData("a.HEIC", true)]
    [InlineData("a.svg", false)]
    [InlineData("a.mp3", false)]
    [InlineData("a.txt", false)]
    [InlineData("a", false)]
    [InlineData("100% a.mp4", true)]
    [InlineData("a%d.jpg", false)]
    public void HasThumbnail_FileName_IsTrueForVideosAndPictures(string fileName, bool hasThumbnail)
    {
        Assert.Equal(hasThumbnail, MediaTools.HasThumbnail(fileName));
    }

    #region GetThumbnailArguments
    [Fact]
    public void GetThumbnailArguments_Video_SearchesItsKeyFramesForOneThatIsNotBlack()
    {
        List<string> arguments = MediaTools.GetThumbnailArguments(FilePath, new MediaFacts { LengthInSeconds = 3933.933333 }, ThumbnailPath);

        List<string> inputArguments = arguments[..arguments.IndexOf("-i")];
        Assert.Equal("nokey", CommandLine.ValueAfter(inputArguments, "-skip_frame"));
        Assert.Equal("60", CommandLine.ValueAfter(inputArguments, "-t"));
        Assert.Equal("5", CommandLine.ValueAfter(inputArguments, "-ss"));
        Assert.Contains("-noaccurate_seek", inputArguments);
        Assert.EndsWith("YAVG:value=5:function=greater", CommandLine.ValueAfter(arguments, "-filter:v"), StringComparison.Ordinal);
    }

    // After a seek past its end, ffmpeg would find no frame
    [Fact]
    public void GetThumbnailArguments_VideoOfAFewSeconds_SearchesFromItsStart()
    {
        List<string> arguments = MediaTools.GetThumbnailArguments(FilePath, new MediaFacts { LengthInSeconds = 3 }, ThumbnailPath);

        Assert.Contains("-skip_frame", arguments);
        Assert.DoesNotContain("-ss", arguments);
    }

    [Fact]
    public void GetThumbnailArguments_VideoWithACover_TakesTheCoverFromTheEndOfTheFile()
    {
        List<string> arguments = MediaTools.GetThumbnailArguments(FilePath, new MediaFacts { LengthInSeconds = 60, CoverStreamIndex = 2 }, ThumbnailPath);

        Assert.Equal("0:2", CommandLine.ValueAfter(arguments, "-map"));
        Assert.True(arguments.IndexOf("-map") > arguments.IndexOf("-i"), "It picks a stream of the input before it.");
        Assert.Equal("-1", CommandLine.ValueAfter(arguments[..arguments.IndexOf("-i")], "-sseof"));
        Assert.DoesNotContain("-skip_frame", arguments);
        Assert.StartsWith("setpts=0,", CommandLine.ValueAfter(arguments, "-filter:v"), StringComparison.Ordinal);
        Assert.Contains("crop=640:360", CommandLine.ValueAfter(arguments, "-filter:v"));
    }

    [Fact]
    public void GetThumbnailArguments_Picture_WritesOneSmallJpegToTheThumbnailPath()
    {
        List<string> arguments = MediaTools.GetThumbnailArguments(FilePath, new MediaFacts { Width = 4000, Height = 3000 }, ThumbnailPath);

        Assert.Equal(FilePath, CommandLine.ValueAfter(arguments, "-i"));
        Assert.Equal(MediaConstants.AllowedFormats, CommandLine.ValueAfter(arguments, "-format_whitelist"));
        Assert.True(arguments.IndexOf("-format_whitelist") < arguments.IndexOf("-i"), "An option after the input is for the thumbnail.");
        Assert.DoesNotContain("-map", arguments);
        Assert.DoesNotContain("-skip_frame", arguments);
        Assert.Equal("1", CommandLine.ValueAfter(arguments, "-frames:v"));
        Assert.Equal("scale='min(640,iw)':-2", CommandLine.ValueAfter(arguments, "-filter:v"));
        Assert.Equal("4", CommandLine.ValueAfter(arguments, "-qscale:v"));
        Assert.Equal("mjpeg", CommandLine.ValueAfter(arguments, "-f"));
        Assert.Equal(ThumbnailPath, arguments[^1]);
    }
    #endregion
}
