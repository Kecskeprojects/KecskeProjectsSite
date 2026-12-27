using Backend.Communication.Internal;
using Backend.Constants;
using Backend.Tools;
using System.Globalization;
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
    public void GetThumbnailArguments_Video_SeeksToATenthOfItsLength()
    {
        List<string> arguments = MediaTools.GetThumbnailArguments(FilePath, new MediaFacts { LengthInSeconds = 3933.933333 }, ThumbnailPath);

        Assert.Equal("393.393", CommandLine.ValueAfter(arguments, "-ss"));
        Assert.True(arguments.IndexOf("-ss") < arguments.IndexOf("-i"), "Seeking before the input jumps to a key frame instead of decoding up to it.");
    }

    [Theory]
    [InlineData(null)]
    [InlineData(0.0)]
    public void GetThumbnailArguments_NoLength_TakesTheFirstFrame(double? videoLengthInSeconds)
    {
        List<string> arguments = MediaTools.GetThumbnailArguments(FilePath, new MediaFacts { LengthInSeconds = videoLengthInSeconds }, ThumbnailPath);

        Assert.DoesNotContain("-ss", arguments);
    }

    [Fact]
    public void GetThumbnailArguments_VideoWithACover_TakesTheCoverWithoutSeeking()
    {
        List<string> arguments = MediaTools.GetThumbnailArguments(FilePath, new MediaFacts { LengthInSeconds = 60, CoverStreamIndex = 2 }, ThumbnailPath);

        Assert.Equal("0:2", CommandLine.ValueAfter(arguments, "-map"));
        Assert.True(arguments.IndexOf("-map") > arguments.IndexOf("-i"), "It picks a stream of the input before it.");
        Assert.DoesNotContain("-ss", arguments);
        Assert.Contains("crop=640:360", CommandLine.ValueAfter(arguments, "-filter:v"));
    }

    [Fact]
    public void GetThumbnailArguments_AnyFile_WritesOneSmallJpegToTheThumbnailPath()
    {
        List<string> arguments = MediaTools.GetThumbnailArguments(FilePath, new MediaFacts { LengthInSeconds = 60 }, ThumbnailPath);

        Assert.Equal(FilePath, CommandLine.ValueAfter(arguments, "-i"));
        Assert.Equal(MediaConstants.AllowedFormats, CommandLine.ValueAfter(arguments, "-format_whitelist"));
        Assert.True(arguments.IndexOf("-format_whitelist") < arguments.IndexOf("-i"), "An option after the input is for the thumbnail.");
        Assert.DoesNotContain("-map", arguments);
        Assert.Equal("1", CommandLine.ValueAfter(arguments, "-frames:v"));
        Assert.Equal("scale='min(640,iw)':-2", CommandLine.ValueAfter(arguments, "-filter:v"));
        Assert.Equal("4", CommandLine.ValueAfter(arguments, "-qscale:v"));
        Assert.Equal("mjpeg", CommandLine.ValueAfter(arguments, "-f"));
        Assert.Equal(ThumbnailPath, arguments[^1]);
    }

    // hu-HU writes a decimal comma, which ffmpeg would refuse
    [Fact]
    public void GetThumbnailArguments_CultureWithADecimalComma_WritesAPoint()
    {
        CultureInfo original = CultureInfo.CurrentCulture;
        try
        {
            CultureInfo.CurrentCulture = CultureInfo.GetCultureInfo("hu-HU");

            Assert.Equal("1.5", CommandLine.ValueAfter(MediaTools.GetThumbnailArguments(FilePath, new MediaFacts { LengthInSeconds = 15 }, ThumbnailPath), "-ss"));
        }
        finally
        {
            CultureInfo.CurrentCulture = original;
        }
    }
    #endregion
}
