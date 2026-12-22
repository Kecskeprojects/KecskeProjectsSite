using Backend.Tools;
using System.Globalization;
using Tests.Common.Tools;

namespace Tests.Unit.Backend.Tools;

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
        Assert.Equal("scale='min(640,iw)':-2", ValueAfter(arguments, "-filter:v"));
        Assert.Equal("4", ValueAfter(arguments, "-qscale:v"));
        Assert.Equal("mjpeg", ValueAfter(arguments, "-f"));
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

    private static string ValueAfter(List<string> arguments, string option)
    {
        return arguments[arguments.IndexOf(option) + 1];
    }
}
