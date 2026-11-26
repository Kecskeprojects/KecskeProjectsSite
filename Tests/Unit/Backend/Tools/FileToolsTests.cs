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
    public void IsVisible_HiddenFolder_ReturnsFalse()
    {
        DirectoryInfo folder = new(directory.CreateFolder(".thumbnails"));
        folder.Attributes |= FileAttributes.Hidden;

        Assert.False(FileTools.IsVisible(folder));
    }

    [Fact]
    public void IsVisible_MissingFile_ReturnsFalse()
    {
        Assert.False(FileTools.IsVisible(new FileInfo(directory.PathOf("missing.mp4"))));
    }
    #endregion

    #region GetFullPathIfValid
    [Fact]
    public void GetFullPathIfValid_FolderInsideTheCategory_ReturnsItsFullPath()
    {
        string folder = directory.CreateFolder("Videos", "2024");

        string fullPath = FileTools.GetFullPathIfValid(true, directory.FullPath, new FileStorageTargetPathDetails("Videos/2024"));

        Assert.Equal(folder, fullPath);
    }

    [Fact]
    public void GetFullPathIfValid_CategoryFolderItself_ReturnsItsFullPath()
    {
        string folder = directory.CreateFolder("Videos");

        string fullPath = FileTools.GetFullPathIfValid(true, directory.FullPath, new FileStorageTargetPathDetails("Videos"));

        Assert.Equal(folder, fullPath);
    }

    [Fact]
    public void GetFullPathIfValid_NoAccess_Throws403()
    {
        _ = directory.CreateFolder("Videos");

        ApiException exception = Assert.Throws<ApiException>(
            () => FileTools.GetFullPathIfValid(false, directory.FullPath, new FileStorageTargetPathDetails("Videos")));

        Assert.Equal(StatusCodes.Status403Forbidden, exception.StatusCode);
    }

    [Fact]
    public void GetFullPathIfValid_MissingFolder_Throws404()
    {
        _ = directory.CreateFolder("Videos");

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
        _ = directory.CreateFolder("Videos", "2024");
        _ = directory.CreateFolder("Music");
        _ = directory.CreateFolder("VideosOld");

        ApiException exception = Assert.Throws<ApiException>(
            () => FileTools.GetFullPathIfValid(true, directory.FullPath, new FileStorageTargetPathDetails(targetPath)));

        Assert.Equal(StatusCodes.Status404NotFound, exception.StatusCode);
    }

    [Fact]
    public void GetFullPathIfValid_PathLeavingTheBaseFolder_Throws404()
    {
        string baseDirectory = directory.CreateFolder("Files");
        _ = directory.CreateFolder("Files", "Videos");
        _ = directory.CreateFolder("Outside");

        ApiException exception = Assert.Throws<ApiException>(
            () => FileTools.GetFullPathIfValid(true, baseDirectory, new FileStorageTargetPathDetails("Videos/../../Outside")));

        Assert.Equal(StatusCodes.Status404NotFound, exception.StatusCode);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public void GetFullPathIfValid_NoBaseFolderConfigured_ThrowsInvalidOperation(string? baseDirectory)
    {
        _ = Assert.Throws<InvalidOperationException>(
            () => FileTools.GetFullPathIfValid(true, baseDirectory, new FileStorageTargetPathDetails("Videos")));
    }

    [Fact]
    public void GetFullPathIfValid_BaseFolderMissing_ThrowsInvalidOperation()
    {
        _ = Assert.Throws<InvalidOperationException>(
            () => FileTools.GetFullPathIfValid(true, directory.PathOf("missing"), new FileStorageTargetPathDetails("Videos")));
    }
    #endregion

    #region GetFilePathInDirectory
    [Theory]
    [InlineData("video.mp4")]
    [InlineData("holiday video (2024).mp4")]
    [InlineData("..hidden start.txt")]
    public void GetFilePathInDirectory_PlainFileName_ReturnsThePathInTheFolder(string fileName)
    {
        string filePath = FileTools.GetFilePathInDirectory(directory.FullPath, fileName);

        Assert.Equal(directory.PathOf(fileName), filePath);
    }

    // The name comes from the client, so anything that could point outside the folder is rejected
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
    public void GetFilePathInDirectory_NotAPlainFileName_Throws400(string? fileName)
    {
        ApiException exception = Assert.Throws<ApiException>(() => FileTools.GetFilePathInDirectory(directory.FullPath, fileName));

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
