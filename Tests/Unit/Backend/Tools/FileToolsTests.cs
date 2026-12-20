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

    // Each target exists, so only the check that the path stays inside the category can reject it
    [Theory]
    [InlineData("Videos/../Music")]
    [InlineData("Videos/../VideosOld")]
    [InlineData("Videos/2024/../../Music")]
    public void GetFullPathIfValid_PathLeavingTheCategory_Throws404(string targetPath)
    {
        _ = directory.CreateFileDirectory("Videos", "2024");
        _ = directory.CreateFileDirectory("Music");
        _ = directory.CreateFileDirectory("VideosOld");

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

    #region IsSameOrInsideDirectory
    [Theory]
    [InlineData(@"C:\Files\Videos")]
    [InlineData(@"C:\Files\Videos\2024")]
    [InlineData(@"C:\Files\Videos\2024\Summer")]
    [InlineData(@"C:\Files\Videos\..hidden")]
    public void IsSameOrInsideDirectory_SameOrInside_ReturnsTrue(string fullPath)
    {
        Assert.True(FileTools.IsSameOrInsideDirectory(@"C:\Files\Videos", fullPath));
    }

    [Theory]
    [InlineData(@"C:\Files")]
    [InlineData(@"C:\Files\Music")]
    [InlineData(@"C:\Files\VideosOld")]
    [InlineData(@"D:\Files\Videos")]
    public void IsSameOrInsideDirectory_OutsideOrOnAnotherDrive_ReturnsFalse(string fullPath)
    {
        Assert.False(FileTools.IsSameOrInsideDirectory(@"C:\Files\Videos", fullPath));
    }
    #endregion

    #region GetClientSubPath
    [Theory]
    [InlineData(@"C:\Files\Videos", "Videos")]
    [InlineData(@"C:\Files\Videos\2024\Summer", "Videos/2024/Summer")]
    [InlineData(@"C:\Files\Videos\v1.2", "Videos/v1.2")]
    public void GetClientSubPath_FolderInTheCategory_ReturnsTheCategoryAndSlashSeparatedFolders(string directoryPath, string expected)
    {
        Assert.Equal(expected, FileTools.GetClientSubPath(@"C:\Files", "Videos", directoryPath));
    }
    #endregion
}
