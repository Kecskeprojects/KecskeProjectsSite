using Backend.Communication.Internal;
using Microsoft.AspNetCore.Http;

namespace Tests.Unit.Backend.Communication.Internal;

public class FileStorageTargetPathDetailsTests
{
    [Fact]
    public void Constructor_FileDirectoryPath_GivesItWithBothSeparators()
    {
        FileStorageTargetPathDetails details = new("Videos/2024/Summer");

        Assert.Equal("Videos/2024/Summer", details.FileDirectoryPath);
        Assert.Equal(Path.Combine("Videos", "2024", "Summer"), details.RelativeFileDirectory);
        Assert.Null(details.FileClientHash);
    }

    [Fact]
    public void Constructor_FilePath_TakesTheLastPartAsTheHash()
    {
        FileStorageTargetPathDetails details = new("Videos/2024/abc123", isFile: true);

        Assert.Equal("Videos/2024", details.FileDirectoryPath);
        Assert.Equal(Path.Combine("Videos", "2024"), details.RelativeFileDirectory);
        Assert.Equal("abc123", details.FileClientHash);
    }

    [Theory]
    [InlineData("/Videos/2024/")]
    [InlineData("Videos//2024")]
    [InlineData(@"Videos\2024")]
    [InlineData("Videos/2024?download=true")]
    public void Constructor_ExtraSeparatorsOrQuery_AreDropped(string targetPath)
    {
        FileStorageTargetPathDetails details = new(targetPath);

        Assert.Equal("Videos/2024", details.FileDirectoryPath);
        Assert.Equal(Path.Combine("Videos", "2024"), details.RelativeFileDirectory);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("/")]
    [InlineData("//")]
    public void Constructor_NoFileDirectory_Throws400(string? targetPath)
    {
        ApiException exception = Assert.Throws<ApiException>(() => new FileStorageTargetPathDetails(targetPath));

        Assert.Equal(StatusCodes.Status400BadRequest, exception.StatusCode);
    }

    [Fact]
    public void Constructor_FilePathWithoutHash_Throws400()
    {
        ApiException exception = Assert.Throws<ApiException>(() => new FileStorageTargetPathDetails("Videos", isFile: true));

        Assert.Equal(StatusCodes.Status400BadRequest, exception.StatusCode);
    }
}
