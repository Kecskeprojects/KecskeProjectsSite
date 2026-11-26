using Backend.Tools;

namespace Tests.Unit.Backend.Tools;

// The hash of a file's full path is the file's identifier in the download URL
public class EncryptionToolsTests
{
    [Fact]
    public void GetMD5HashHexString_KnownInput_ReturnsItsMd5AsLowercaseHex()
    {
        Assert.Equal("900150983cd24fb0d6963f7d28e17f72", EncryptionTools.GetMD5HashHexString("abc"));
    }

    // Windows paths are case-insensitive, so a path written differently is still the same file
    [Theory]
    [InlineData(@"C:\Files\Videos\Movie.MP4", @"c:\files\videos\movie.mp4")]
    [InlineData(@"D:\Megosztás\Árvíztűrő.MP4", @"d:\megosztás\árvíztűrő.mp4")]
    public void GetMD5HashHexString_SamePathInAnotherCase_ReturnsTheSameHash(string path, string otherCase)
    {
        Assert.Equal(EncryptionTools.GetMD5HashHexString(path), EncryptionTools.GetMD5HashHexString(otherCase));
    }

    [Fact]
    public void GetMD5HashHexString_DifferentPaths_ReturnDifferentHashes()
    {
        Assert.NotEqual(
            EncryptionTools.GetMD5HashHexString(@"C:\Files\Videos\a.mp4"),
            EncryptionTools.GetMD5HashHexString(@"C:\Files\Videos\b.mp4"));
    }
}
