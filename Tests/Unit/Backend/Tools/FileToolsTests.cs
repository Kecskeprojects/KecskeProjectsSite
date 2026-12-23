using Backend.Communication.Internal;
using Backend.Tools;
using Microsoft.AspNetCore.Http;
using System.Globalization;
using Tests.Common.Tools;

namespace Tests.Unit.Backend.Tools;

public sealed class FileToolsTests : IDisposable
{
    private readonly TemporaryDirectory directory = new();

    public void Dispose()
    {
        directory.Dispose();
    }

    #region JoinFileDirectoryPath
    [Theory]
    [InlineData(null, "Videos", "Videos")]
    [InlineData("Videos/2024", "Summer", "Videos/2024/Summer")]
    public void JoinFileDirectoryPath_FileDirectoryInAnotherOne_JoinsThemWithASlash(string? fileDirectoryPath, string name, string expected)
    {
        Assert.Equal(expected, FileTools.JoinFileDirectoryPath(fileDirectoryPath, name));
    }
    #endregion

    #region GetFullBaseFileDirectoryPath
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public void GetFullBaseFileDirectoryPath_NotConfigured_ThrowsInvalidOperation(string? baseFileDirectory)
    {
        _ = Assert.Throws<InvalidOperationException>(() => FileTools.GetFullBaseFileDirectoryPath(baseFileDirectory));
    }

    [Fact]
    public void GetFullBaseFileDirectoryPath_Missing_ThrowsInvalidOperation()
    {
        _ = Assert.Throws<InvalidOperationException>(() => FileTools.GetFullBaseFileDirectoryPath(directory.PathOf("missing")));
    }
    #endregion

    #region GetFullPath
    [Fact]
    public void GetFullPath_FileDirectoryInsideTheCategory_ReturnsItsFullPath()
    {
        string fileDirectory = directory.CreateFileDirectory("Videos", "2024");

        string? fullPath = FileTools.GetFullPath(directory.FullPath, "Videos/2024");

        Assert.Equal(fileDirectory, fullPath);
    }

    [Fact]
    public void GetFullPath_CategoryFileDirectoryItself_ReturnsItsFullPath()
    {
        string fileDirectory = directory.CreateFileDirectory("Videos");

        string? fullPath = FileTools.GetFullPath(directory.FullPath, "Videos");

        Assert.Equal(fileDirectory, fullPath);
    }

    [Fact]
    public void GetFullPath_MissingFileDirectory_ReturnsNull()
    {
        _ = directory.CreateFileDirectory("Videos");

        Assert.Null(FileTools.GetFullPath(directory.FullPath, "Videos/2024"));
    }

    // Windows opens "Videos/Private" for each of these, but the access was checked for what was asked
    [Theory]
    [InlineData("Videos/2024/../Private")]
    [InlineData("Music/../Videos/Private")]
    [InlineData("Videos/./Private")]
    [InlineData("Videos/Private.")]
    [InlineData("Videos/Private...")]
    [InlineData("Videos/Private ")]
    [InlineData("Videos/Private./Deeper")]
    [InlineData("Videos/Private::$INDEX_ALLOCATION")]
    [InlineData("Videos/Private:$I30:$INDEX_ALLOCATION")]
    [InlineData("Videos/Private::$INDEX_ALLOCATION/Deeper")]
    [InlineData("Videos//Private")]
    [InlineData("Videos/Private/")]
    [InlineData("/Videos/Private")]
    [InlineData(@"Videos\Private")]
    [InlineData(@"Videos/Private\Deeper")]
    public void GetFullPath_AnotherSpellingOfAFileDirectory_ReturnsNull(string fileDirectoryPath)
    {
        _ = directory.CreateFileDirectory("Videos", "2024");
        _ = directory.CreateFileDirectory("Videos", "Private", "Deeper");
        _ = directory.CreateFileDirectory("Music");
        Assert.True(Directory.Exists(Path.Join(directory.FullPath, fileDirectoryPath)));

        Assert.Null(FileTools.GetFullPath(directory.FullPath, fileDirectoryPath));
    }

    // A new file directory doesn't always get a short name, so this uses one every Windows has. Some have no short names
    [Fact]
    public void GetFullPath_ShortNameOfAFileDirectory_ReturnsNull()
    {
        string driveRoot = Path.GetPathRoot(Environment.SystemDirectory)!;
        Assert.SkipUnless(Directory.Exists(Path.Combine(driveRoot, "PROGRA~1")), "This drive has no short names.");

        Assert.Null(FileTools.GetFullPath(driveRoot, "PROGRA~1"));
        Assert.NotNull(FileTools.GetFullPath(driveRoot, "Program Files"));
    }

    [Theory]
    [InlineData("videos/PRIVATE")]
    [InlineData("Videos/v1.2 (~1) #&%")]
    public void GetFullPath_AnotherCaseOrUnusualName_ReturnsItsFullPath(string fileDirectoryPath)
    {
        _ = directory.CreateFileDirectory("Videos", "Private");
        _ = directory.CreateFileDirectory("Videos", "v1.2 (~1) #&%");

        string? fullPath = FileTools.GetFullPath(directory.FullPath, fileDirectoryPath);

        Assert.Equal(directory.PathOf(fileDirectoryPath.Split('/')), fullPath);
    }

    // A drive or another computer instead of a path inside the base file directory
    [Theory]
    [InlineData("C:/Windows")]
    [InlineData("C:")]
    [InlineData("/Windows")]
    [InlineData("//localhost/C$/Windows")]
    public void GetFullPath_PathOfItsOwn_ReturnsNull(string fileDirectoryPath)
    {
        Assert.Null(FileTools.GetFullPath(directory.FullPath, fileDirectoryPath));
    }

    [Fact]
    public void GetFullPath_PathLeavingTheBaseFileDirectory_ReturnsNull()
    {
        string baseFileDirectory = directory.CreateFileDirectory("Files");
        _ = directory.CreateFileDirectory("Files", "Videos");
        _ = directory.CreateFileDirectory("Outside");

        Assert.Null(FileTools.GetFullPath(baseFileDirectory, "Videos/../../Outside"));
    }
    #endregion

    #region GetFilePathInFileDirectory
    [Theory]
    [InlineData("video.mp4")]
    [InlineData("holiday video (2024).mp4")]
    [InlineData("..hidden start.txt")]
    public void GetFilePathInFileDirectory_PlainFileName_ReturnsThePathInTheFileDirectory(string fileName)
    {
        string filePath = FileTools.GetFilePathInFileDirectory(directory.FullPath, fileName);

        Assert.Equal(directory.PathOf(fileName), filePath);
    }

    // The name comes from the client, so anything that could point outside the file directory is rejected
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData(" ")]
    [InlineData(".")]
    [InlineData("..")]
    [InlineData("...")]
    [InlineData("x.txt.")]
    [InlineData("x.txt ")]
    [InlineData(@"..\x.txt")]
    [InlineData("../x.txt")]
    [InlineData(@"sub\x.txt")]
    [InlineData("sub/x.txt")]
    [InlineData(@"C:\x.txt")]
    [InlineData("C:x.txt")]
    [InlineData("x.txt:stream")]
    [InlineData("a<b.txt")]
    [InlineData("a|b.txt")]
    [InlineData("a*b.txt")]
    [InlineData("a?b.txt")]
    public void GetFilePathInFileDirectory_NotAPlainFileName_Throws400(string? fileName)
    {
        ApiException exception = Assert.Throws<ApiException>(() => FileTools.GetFilePathInFileDirectory(directory.FullPath, fileName));

        Assert.Equal(StatusCodes.Status400BadRequest, exception.StatusCode);
    }
    #endregion

    #region GetPathHash
    [Fact]
    public void GetPathHash_KnownInput_ReturnsItsMd5AsLowercaseHex()
    {
        Assert.Equal("900150983cd24fb0d6963f7d28e17f72", FileTools.GetPathHash("abc"));
    }

    // Windows paths are case-insensitive, so a path written differently is still the same file
    [Theory]
    [InlineData(@"C:\Files\Videos\Movie.MP4", @"c:\files\videos\movie.mp4")]
    [InlineData(@"D:\Megosztás\Árvíztűrő.MP4", @"d:\megosztás\árvíztűrő.mp4")]
    public void GetPathHash_SamePathInAnotherCase_ReturnsTheSameHash(string path, string otherCase)
    {
        Assert.Equal(FileTools.GetPathHash(path), FileTools.GetPathHash(otherCase));
    }

    [Fact]
    public void GetPathHash_DifferentPaths_ReturnDifferentHashes()
    {
        Assert.NotEqual(
            FileTools.GetPathHash(@"C:\Files\Videos\a.mp4"),
            FileTools.GetPathHash(@"C:\Files\Videos\b.mp4"));
    }

    // Under a Turkish culture a culture-aware ToLower turns "I" into "ı", which would change the hash of every path with an "I"
    [Theory]
    [InlineData("tr-TR")]
    [InlineData("hu-HU")]
    [InlineData("en-US")]
    public void GetPathHash_AnyCulture_GivesTheSameHash(string cultureName)
    {
        const string path = @"C:\FILES\VIDEOS\MOVIE IN INDIA.MP4";
        string invariantHash = HashUnder(CultureInfo.InvariantCulture, path);

        Assert.Equal(invariantHash, HashUnder(CultureInfo.GetCultureInfo(cultureName), path));
        Assert.Equal(invariantHash, HashUnder(CultureInfo.InvariantCulture, path.ToLowerInvariant()));
    }

    private static string HashUnder(CultureInfo culture, string path)
    {
        CultureInfo original = CultureInfo.CurrentCulture;
        try
        {
            CultureInfo.CurrentCulture = culture;
            return FileTools.GetPathHash(path);
        }
        finally
        {
            CultureInfo.CurrentCulture = original;
        }
    }
    #endregion
}
