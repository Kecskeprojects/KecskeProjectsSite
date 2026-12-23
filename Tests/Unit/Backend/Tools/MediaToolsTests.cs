using Backend.Tools;
using System.Globalization;
using Tests.Common.Tools;

namespace Tests.Unit.Backend.Tools;

public class MediaToolsTests
{
    private const string FilePath = @"C:\Files\Videos\A movie.mp4";
    private const string ThumbnailPath = @"C:\Files\.thumbnails\Videos\A movie.mp4.tmp";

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

    #region GetThumbnailArguments
    [Fact]
    public void GetThumbnailArguments_Video_SeeksToATenthOfItsLength()
    {
        List<string> arguments = MediaTools.GetThumbnailArguments(FilePath, 3933.933333, ThumbnailPath);

        Assert.Equal("393.393", CommandLine.ValueAfter(arguments, "-ss"));
        Assert.True(arguments.IndexOf("-ss") < arguments.IndexOf("-i"), "Seeking before the input jumps to a key frame instead of decoding up to it.");
    }

    [Theory]
    [InlineData(null)]
    [InlineData(0.0)]
    public void GetThumbnailArguments_NoLength_TakesTheFirstFrame(double? videoLengthInSeconds)
    {
        List<string> arguments = MediaTools.GetThumbnailArguments(FilePath, videoLengthInSeconds, ThumbnailPath);

        Assert.DoesNotContain("-ss", arguments);
    }

    [Fact]
    public void GetThumbnailArguments_AnyFile_WritesOneSmallJpegToTheThumbnailPath()
    {
        List<string> arguments = MediaTools.GetThumbnailArguments(FilePath, 60, ThumbnailPath);

        Assert.Equal(FilePath, CommandLine.ValueAfter(arguments, "-i"));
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

            Assert.Equal("1.5", CommandLine.ValueAfter(MediaTools.GetThumbnailArguments(FilePath, 15, ThumbnailPath), "-ss"));
        }
        finally
        {
            CultureInfo.CurrentCulture = original;
        }
    }
    #endregion
}
