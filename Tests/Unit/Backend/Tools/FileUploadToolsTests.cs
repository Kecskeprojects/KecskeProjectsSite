using Backend.Communication.Internal;
using Backend.Tools;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging.Abstractions;
using Tests.Common.Tools;

namespace Tests.Unit.Backend.Tools;

public sealed class FileUploadToolsTests : IDisposable
{
    // A 13-byte file, uploaded in chunks of 5, 5 and 3 bytes
    private const int TotalSize = 13;

    private static readonly byte[] wholeFile = Bytes(TotalSize, seed: 1);

    // The cleanup deletes partial files last written before this
    private static readonly DateTime cutoffUtc = new(2026, 11, 30, 12, 0, 0, DateTimeKind.Utc);

    private readonly TemporaryDirectory directory = new();

    public void Dispose()
    {
        directory.Dispose();
    }

    [Fact]
    public async Task WriteUploadChunkAsync_FirstChunk_ReturnsFalseAndKeepsAHiddenPartialFile()
    {
        bool isComplete = await WriteAsync("a.bin", 0, wholeFile[..5]);

        FileInfo partialFile = new(directory.PathOf("a.bin.partial"));
        Assert.False(isComplete);
        Assert.True(partialFile.Exists);
        Assert.True(partialFile.Attributes.HasFlag(FileAttributes.Hidden));
        Assert.Equal(5, partialFile.Length);
        Assert.False(FileAccessTools.IsVisible(partialFile));
        Assert.False(File.Exists(directory.PathOf("a.bin")));
    }

    [Fact]
    public async Task WriteUploadChunkAsync_AllChunksInOrder_GivesTheFileItsRealName()
    {
        Assert.False(await WriteAsync("a.bin", 0, wholeFile[..5]));
        Assert.False(await WriteAsync("a.bin", 5, wholeFile[5..10]));
        Assert.True(await WriteAsync("a.bin", 10, wholeFile[10..]));

        FileInfo file = new(directory.PathOf("a.bin"));
        Assert.Equal(wholeFile, await File.ReadAllBytesAsync(file.FullName, TestContext.Current.CancellationToken));
        Assert.True(FileAccessTools.IsVisible(file));
        Assert.False(File.Exists(directory.PathOf("a.bin.partial")));
    }

    [Fact]
    public async Task WriteUploadChunkAsync_EmptyFile_CompletesAtOnce()
    {
        Assert.True(await WriteAsync("empty.txt", 0, [], totalSize: 0));

        FileInfo file = new(directory.PathOf("empty.txt"));
        Assert.Equal(0, file.Length);
        Assert.True(FileAccessTools.IsVisible(file));
    }

    [Fact]
    public async Task WriteUploadChunkAsync_FileAlreadyExists_Throws409AndLeavesItAlone()
    {
        string existingFile = directory.PathOf("a.bin");
        await File.WriteAllTextAsync(existingFile, "keep me", TestContext.Current.CancellationToken);

        Assert.Equal(StatusCodes.Status409Conflict, await StatusOfFailedWriteAsync("a.bin", 0, wholeFile[..5]));
        Assert.Equal("keep me", await File.ReadAllTextAsync(existingFile, TestContext.Current.CancellationToken));
    }

    [Fact]
    public async Task WriteUploadChunkAsync_SameChunkTwice_Throws409()
    {
        _ = await WriteAsync("a.bin", 0, wholeFile[..5]);
        _ = await WriteAsync("a.bin", 5, wholeFile[5..10]);

        Assert.Equal(StatusCodes.Status409Conflict, await StatusOfFailedWriteAsync("a.bin", 5, wholeFile[5..10]));
        Assert.Equal(10, new FileInfo(directory.PathOf("a.bin.partial")).Length);
    }

    [Fact]
    public async Task WriteUploadChunkAsync_ChunkOutOfOrder_Throws409()
    {
        _ = await WriteAsync("a.bin", 0, wholeFile[..5]);

        Assert.Equal(StatusCodes.Status409Conflict, await StatusOfFailedWriteAsync("a.bin", 10, wholeFile[10..]));
    }

    [Fact]
    public async Task WriteUploadChunkAsync_ChunkWithoutAStartedUpload_Throws409()
    {
        Assert.Equal(StatusCodes.Status409Conflict, await StatusOfFailedWriteAsync("a.bin", 5, wholeFile[5..10]));
    }

    [Fact]
    public async Task WriteUploadChunkAsync_StartAgainAfterAFailedUpload_ReplacesThePartialFile()
    {
        byte[] otherFile = Bytes(TotalSize, seed: 100);
        _ = await WriteAsync("a.bin", 0, wholeFile[..5]);

        Assert.True(await WriteAsync("a.bin", 0, otherFile));

        Assert.Equal(otherFile, await File.ReadAllBytesAsync(directory.PathOf("a.bin"), TestContext.Current.CancellationToken));
        Assert.False(File.Exists(directory.PathOf("a.bin.partial")));
    }

    [Fact]
    public async Task WriteUploadChunkAsync_MoreBytesThanTheStatedSize_Throws400AndDeletesThePartialFile()
    {
        Assert.Equal(StatusCodes.Status400BadRequest, await StatusOfFailedWriteAsync("a.bin", 0, wholeFile[..5], totalSize: 3));
        Assert.False(File.Exists(directory.PathOf("a.bin.partial")));
    }

    // A visible file with the partial file's name wasn't made by an upload
    [Fact]
    public async Task WriteUploadChunkAsync_VisibleFileWithThePartialName_Throws409AndLeavesItAlone()
    {
        string visibleFile = directory.PathOf("a.bin.partial");
        await File.WriteAllTextAsync(visibleFile, "keep me", TestContext.Current.CancellationToken);

        Assert.Equal(StatusCodes.Status409Conflict, await StatusOfFailedWriteAsync("a.bin", 0, wholeFile[..5]));
        Assert.Equal("keep me", await File.ReadAllTextAsync(visibleFile, TestContext.Current.CancellationToken));
    }

    [Theory]
    [InlineData(-1, TotalSize)]
    [InlineData(TotalSize + 1, TotalSize)]
    [InlineData(0, -1)]
    public async Task WriteUploadChunkAsync_InvalidPositionOrSize_Throws400(long offset, long totalSize)
    {
        Assert.Equal(StatusCodes.Status400BadRequest, await StatusOfFailedWriteAsync("a.bin", offset, wholeFile[..5], totalSize));
    }

    [Fact]
    public void DeleteAbandonedPartialUploads_HiddenPartialFileWrittenBeforeTheCutoff_IsDeletedAtAnyDepth()
    {
        string partialFile = directory.CreateFile(FileAttributes.Hidden, cutoffUtc.AddMinutes(-1), "Videos", "2024", "a.bin.partial");

        int deleted = FileUploadTools.DeleteAbandonedPartialUploads(NullLogger.Instance, directory.FullPath, cutoffUtc);

        Assert.Equal(1, deleted);
        Assert.False(File.Exists(partialFile));
    }

    // An upload still running writes to its partial file
    [Fact]
    public void DeleteAbandonedPartialUploads_PartialFileWrittenSinceTheCutoff_IsKept()
    {
        string partialFile = directory.CreateFile(FileAttributes.Hidden, cutoffUtc.AddMinutes(1), "Videos", "a.bin.partial");

        int deleted = FileUploadTools.DeleteAbandonedPartialUploads(NullLogger.Instance, directory.FullPath, cutoffUtc);

        Assert.Equal(0, deleted);
        Assert.True(File.Exists(partialFile));
    }

    // Only an upload makes a partial file, and hides it: a visible one, or another hidden file, was put there some other way
    [Theory]
    [InlineData(FileAttributes.Normal, "a.bin.partial")]
    [InlineData(FileAttributes.Hidden, "a.bin")]
    [InlineData(FileAttributes.Hidden, "a.partial.bin")]
    public void DeleteAbandonedPartialUploads_FileAnUploadDidntLeave_IsKept(FileAttributes attributes, string fileName)
    {
        string file = directory.CreateFile(attributes, cutoffUtc.AddDays(-30), "Videos", fileName);

        int deleted = FileUploadTools.DeleteAbandonedPartialUploads(NullLogger.Instance, directory.FullPath, cutoffUtc);

        Assert.Equal(0, deleted);
        Assert.True(File.Exists(file));
    }

    // A file that can't be deleted now is left for the next run, and doesn't stop the others
    [Fact]
    public void DeleteAbandonedPartialUploads_PartialFileStillOpen_IsKeptAndTheOthersAreDeleted()
    {
        string openFile = directory.CreateFile(FileAttributes.Hidden, cutoffUtc.AddDays(-1), "Videos", "a.bin.partial");
        string otherFile = directory.CreateFile(FileAttributes.Hidden, cutoffUtc.AddDays(-1), "Videos", "b.bin.partial");
        using FileStream openStream = new(openFile, FileMode.Open, FileAccess.Read, FileShare.None);

        int deleted = FileUploadTools.DeleteAbandonedPartialUploads(NullLogger.Instance, directory.FullPath, cutoffUtc);

        Assert.Equal(1, deleted);
        Assert.True(File.Exists(openFile));
        Assert.False(File.Exists(otherFile));
    }

    private async Task<bool> WriteAsync(string fileName, long offset, byte[] chunk, long totalSize = TotalSize)
    {
        await using MemoryStream content = new(chunk);
        return await FileUploadTools.WriteUploadChunkAsync(
            directory.PathOf(fileName),
            offset,
            totalSize,
            content,
            TestContext.Current.CancellationToken);
    }

    private async Task<int> StatusOfFailedWriteAsync(string fileName, long offset, byte[] chunk, long totalSize = TotalSize)
    {
        ApiException exception = await Assert.ThrowsAsync<ApiException>(() => WriteAsync(fileName, offset, chunk, totalSize));
        return exception.StatusCode;
    }

    private static byte[] Bytes(int count, byte seed)
    {
        return Enumerable.Range(0, count).Select(index => (byte) (seed + index)).ToArray();
    }
}
