using Backend.Communication.Internal;
using Backend.Tools;
using Microsoft.AspNetCore.Http;
using Tests.Common.Tools;

namespace Tests.Unit.Backend.Tools;

public sealed class FileToolsTests : IDisposable
{
    private readonly TemporaryDirectory directory = new();

    public void Dispose()
    {
        directory.Dispose();
    }

    #region IsVisible
    [Fact]
    public void IsVisible_PlainFile_ReturnsTrue()
    {
        string path = directory.PathOf("video.mp4");
        File.WriteAllText(path, "x");

        Assert.True(FileTools.IsVisible(new FileInfo(path)));
    }

    [Theory]
    [InlineData(FileAttributes.Hidden)]
    [InlineData(FileAttributes.System)]
    public void IsVisible_HiddenOrSystemFile_ReturnsFalse(FileAttributes attribute)
    {
        string path = directory.PathOf("desktop.ini");
        File.WriteAllText(path, "x");
        File.SetAttributes(path, attribute);

        Assert.False(FileTools.IsVisible(new FileInfo(path)));
    }

    [Fact]
    public void IsVisible_HiddenFileDirectory_ReturnsFalse()
    {
        DirectoryInfo fileDirectory = new(directory.CreateFileDirectory(".thumbnails"));
        fileDirectory.Attributes |= FileAttributes.Hidden;

        Assert.False(FileTools.IsVisible(fileDirectory));
    }

    [Fact]
    public void IsVisible_MissingFile_ReturnsFalse()
    {
        Assert.False(FileTools.IsVisible(new FileInfo(directory.PathOf("missing.mp4"))));
    }
    #endregion

    #region JoinFileDirectoryPath
    [Theory]
    [InlineData(null, "Videos", "Videos")]
    [InlineData("Videos/2024", "Summer", "Videos/2024/Summer")]
    public void JoinFileDirectoryPath_FileDirectoryInAnotherOne_JoinsThemWithASlash(string? fileDirectoryPath, string name, string expected)
    {
        Assert.Equal(expected, FileTools.JoinFileDirectoryPath(fileDirectoryPath, name));
    }
    #endregion

    #region GetFullPathIfValid
    [Fact]
    public void GetFullPathIfValid_FileDirectoryInsideTheCategory_ReturnsItsFullPath()
    {
        string fileDirectory = directory.CreateFileDirectory("Videos", "2024");

        string fullPath = FileTools.GetFullPathIfValid(true, directory.FullPath, new FileStorageTargetPathDetails("Videos/2024"));

        Assert.Equal(fileDirectory, fullPath);
    }

    [Fact]
    public void GetFullPathIfValid_CategoryFileDirectoryItself_ReturnsItsFullPath()
    {
        string fileDirectory = directory.CreateFileDirectory("Videos");

        string fullPath = FileTools.GetFullPathIfValid(true, directory.FullPath, new FileStorageTargetPathDetails("Videos"));

        Assert.Equal(fileDirectory, fullPath);
    }

    [Fact]
    public void GetFullPathIfValid_NoAccess_Throws403()
    {
        _ = directory.CreateFileDirectory("Videos");

        ApiException exception = Assert.Throws<ApiException>(
            () => FileTools.GetFullPathIfValid(false, directory.FullPath, new FileStorageTargetPathDetails("Videos")));

        Assert.Equal(StatusCodes.Status403Forbidden, exception.StatusCode);
    }

    [Fact]
    public void GetFullPathIfValid_MissingFileDirectory_Throws404()
    {
        _ = directory.CreateFileDirectory("Videos");

        ApiException exception = Assert.Throws<ApiException>(
            () => FileTools.GetFullPathIfValid(true, directory.FullPath, new FileStorageTargetPathDetails("Videos/2024")));

        Assert.Equal(StatusCodes.Status404NotFound, exception.StatusCode);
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
    public void GetFullPathIfValid_AnotherSpellingOfAFileDirectory_Throws404(string targetPath)
    {
        _ = directory.CreateFileDirectory("Videos", "2024");
        _ = directory.CreateFileDirectory("Videos", "Private", "Deeper");
        _ = directory.CreateFileDirectory("Music");
        FileStorageTargetPathDetails details = new(targetPath);
        Assert.True(Directory.Exists(Path.Combine(directory.FullPath, details.RelativeFileDirectory)));

        ApiException exception = Assert.Throws<ApiException>(() => FileTools.GetFullPathIfValid(true, directory.FullPath, details));

        Assert.Equal(StatusCodes.Status404NotFound, exception.StatusCode);
    }

    // A new file directory doesn't always get a short name, so this uses one every Windows has. Some have no short names
    [Fact]
    public void GetFullPathIfValid_ShortNameOfAFileDirectory_Throws404()
    {
        string driveRoot = Path.GetPathRoot(Environment.SystemDirectory)!;
        Assert.SkipUnless(Directory.Exists(Path.Combine(driveRoot, "PROGRA~1")), "This drive has no short names.");

        ApiException exception = Assert.Throws<ApiException>(
            () => FileTools.GetFullPathIfValid(true, driveRoot, new FileStorageTargetPathDetails("PROGRA~1")));

        Assert.Equal(StatusCodes.Status404NotFound, exception.StatusCode);
        _ = FileTools.GetFullPathIfValid(true, driveRoot, new FileStorageTargetPathDetails("Program Files"));
    }

    [Theory]
    [InlineData("videos/PRIVATE")]
    [InlineData("Videos/v1.2 (~1) #&%")]
    public void GetFullPathIfValid_AnotherCaseOrUnusualName_ReturnsItsFullPath(string targetPath)
    {
        _ = directory.CreateFileDirectory("Videos", "Private");
        _ = directory.CreateFileDirectory("Videos", "v1.2 (~1) #&%");

        string fullPath = FileTools.GetFullPathIfValid(true, directory.FullPath, new FileStorageTargetPathDetails(targetPath));

        Assert.Equal(directory.PathOf(targetPath.Split('/')), fullPath);
    }

    // A drive or another computer instead of a path inside the base file directory
    [Theory]
    [InlineData("C:/Windows")]
    [InlineData("C:")]
    [InlineData("//localhost/C$/Windows")]
    public void GetFullPathIfValid_PathOfItsOwn_Throws404(string targetPath)
    {
        ApiException exception = Assert.Throws<ApiException>(
            () => FileTools.GetFullPathIfValid(true, directory.FullPath, new FileStorageTargetPathDetails(targetPath)));

        Assert.Equal(StatusCodes.Status404NotFound, exception.StatusCode);
    }

    [Fact]
    public void GetFullPathIfValid_PathLeavingTheBaseFileDirectory_Throws404()
    {
        string baseFileDirectory = directory.CreateFileDirectory("Files");
        _ = directory.CreateFileDirectory("Files", "Videos");
        _ = directory.CreateFileDirectory("Outside");

        ApiException exception = Assert.Throws<ApiException>(
            () => FileTools.GetFullPathIfValid(true, baseFileDirectory, new FileStorageTargetPathDetails("Videos/../../Outside")));

        Assert.Equal(StatusCodes.Status404NotFound, exception.StatusCode);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public void GetFullPathIfValid_NoBaseFileDirectoryConfigured_ThrowsInvalidOperation(string? baseFileDirectory)
    {
        _ = Assert.Throws<InvalidOperationException>(
            () => FileTools.GetFullPathIfValid(true, baseFileDirectory, new FileStorageTargetPathDetails("Videos")));
    }

    [Fact]
    public void GetFullPathIfValid_BaseFileDirectoryMissing_ThrowsInvalidOperation()
    {
        _ = Assert.Throws<InvalidOperationException>(
            () => FileTools.GetFullPathIfValid(true, directory.PathOf("missing"), new FileStorageTargetPathDetails("Videos")));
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
}
