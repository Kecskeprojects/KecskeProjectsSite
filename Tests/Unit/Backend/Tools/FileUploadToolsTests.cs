using Backend.Communication.Internal;
using Backend.Tools;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging.Abstractions;
using System.Security.AccessControl;
using System.Security.Principal;
using Tests.Common.Tools;

namespace Tests.Unit.Backend.Tools;

public sealed class FileUploadToolsTests : IDisposable
{
    // A 13-byte file, uploaded in chunks of 5, 5 and 3 bytes
    private const int TotalSize = 13;

    // The account uploading, unless a test says otherwise
    private const int AccountId = 1;

    private static readonly byte[] wholeFile = Bytes(TotalSize, seed: 1);

    // The cleanup deletes partial files last written before this
    private static readonly DateTime cutoffUtc = new(2026, 11, 30, 12, 0, 0, DateTimeKind.Utc);

    private readonly TemporaryDirectory directory = new();

    public void Dispose()
    {
        directory.Dispose();
    }

    [Fact]
    public async Task WriteUploadChunkAsync_FirstChunk_ReturnsFalseAndKeepsItInTheHiddenUploadsFolder()
    {
        bool isComplete = await WriteAsync("a.bin", 0, wholeFile[..5]);

        Assert.False(isComplete);
        Assert.Equal(5, new FileInfo(PartialPathOf("a.bin")).Length);
        Assert.Equal(directory.PathOf(".uploads"), Path.GetDirectoryName(PartialPathOf("a.bin")));
        Assert.False(FileAccessTools.IsVisible(new DirectoryInfo(directory.PathOf(".uploads"))));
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
        Assert.False(File.Exists(PartialPathOf("a.bin")));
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

    // A file the account can't see, or a file directory, takes the name too, and the answer doesn't tell what has it
    [Theory]
    [InlineData(FileAttributes.Normal, "a file has this name")]
    [InlineData(FileAttributes.Hidden, "a hidden or system file has this name")]
    [InlineData(FileAttributes.System, "a hidden or system file has this name")]
    [InlineData(FileAttributes.Directory, "a file directory has this name")]
    public async Task WriteUploadChunkAsync_NameTaken_ThrowsTheSameConflictWhateverHasIt(FileAttributes whatHasTheName, string expectedLogReason)
    {
        if (whatHasTheName == FileAttributes.Directory)
        {
            _ = directory.CreateFileDirectory("a.bin");
        }
        else
        {
            _ = directory.CreateFile(whatHasTheName, cutoffUtc, "a.bin");
        }

        ApiException exception = await FailedWriteAsync("a.bin", 0, wholeFile[..5]);

        AssertConflict(exception, expectedLogReason);
        Assert.False(File.Exists(PartialPathOf("a.bin")));
    }

    [Fact]
    public async Task WriteUploadChunkAsync_ChunkSentAgainAfterItsConnectionBroke_ReplacesThePartThatArrived()
    {
        _ = await WriteAsync("a.bin", 0, wholeFile[..5]);
        await using BreakingStream brokenChunk = new(wholeFile[5..8]);
        _ = await Assert.ThrowsAsync<IOException>(() => WriteAsync("a.bin", 5, brokenChunk));
        Assert.Equal(8, new FileInfo(PartialPathOf("a.bin")).Length);

        Assert.False(await WriteAsync("a.bin", 5, wholeFile[5..10]));
        Assert.True(await WriteAsync("a.bin", 10, wholeFile[10..]));

        Assert.Equal(wholeFile, await File.ReadAllBytesAsync(directory.PathOf("a.bin"), TestContext.Current.CancellationToken));
    }

    // The browser doesn't know that a chunk arrived when the answer to it was lost
    [Fact]
    public async Task WriteUploadChunkAsync_SameChunkTwice_IsThereOnce()
    {
        _ = await WriteAsync("a.bin", 0, wholeFile[..5]);
        _ = await WriteAsync("a.bin", 5, wholeFile[5..10]);

        Assert.False(await WriteAsync("a.bin", 5, wholeFile[5..10]));

        Assert.Equal(wholeFile[..10], await File.ReadAllBytesAsync(PartialPathOf("a.bin"), TestContext.Current.CancellationToken));
    }

    [Fact]
    public async Task WriteUploadChunkAsync_ChunkOutOfOrder_Throws409()
    {
        _ = await WriteAsync("a.bin", 0, wholeFile[..5]);

        ApiException exception = await FailedWriteAsync("a.bin", 10, wholeFile[10..]);

        AssertConflict(exception, "the chunk starts at byte 10, but 5 bytes of the upload have arrived");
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
        Assert.False(File.Exists(PartialPathOf("a.bin")));
    }

    // Each account has its own partial file, so nobody can continue, replace or measure another account's upload
    [Fact]
    public async Task WriteUploadChunkAsync_AnotherAccountsUploadOfTheSameName_IsLeftAlone()
    {
        _ = await WriteAsync("a.bin", 0, wholeFile[..5], accountId: 2);

        ApiException continued = await FailedWriteAsync("a.bin", 5, wholeFile[5..10]);
        bool isComplete = await WriteAsync("a.bin", 0, wholeFile[..3]);

        AssertConflict(continued, "the chunk starts at byte 5, but 0 bytes of the upload have arrived");
        Assert.False(isComplete);
        Assert.Equal(5, new FileInfo(PartialPathOf("a.bin", 2)).Length);
        Assert.Equal(3, new FileInfo(PartialPathOf("a.bin")).Length);
    }

    [Fact]
    public async Task WriteUploadChunkAsync_MoreBytesThanTheStatedSize_Throws400AndDeletesThePartialFile()
    {
        Assert.Equal(StatusCodes.Status400BadRequest, await StatusOfFailedWriteAsync("a.bin", 0, wholeFile[..5], totalSize: 3));
        Assert.False(File.Exists(PartialPathOf("a.bin")));
    }

    // Two files of the same name in different file directories are different uploads
    [Fact]
    public async Task WriteUploadChunkAsync_SameNameInAnotherFileDirectory_IsAnotherUpload()
    {
        _ = directory.CreateFileDirectory("Videos");
        _ = await WriteAsync("a.bin", 0, wholeFile[..5]);

        Assert.True(await WriteAsync(Path.Combine("Videos", "a.bin"), 0, wholeFile));

        Assert.Equal(5, new FileInfo(PartialPathOf("a.bin")).Length);
    }

    // Windows lets a moved file keep the permissions of the folder it was made in, which may let more users in
    [Fact]
    public async Task WriteUploadChunkAsync_FinishedFile_TakesThePermissionsOfItsFileDirectory()
    {
        DirectoryInfo restricted = new(directory.CreateFileDirectory("Private"));
        DirectorySecurity onlyMe = new();
        onlyMe.SetAccessRuleProtection(isProtected: true, preserveInheritance: false);
        onlyMe.AddAccessRule(new FileSystemAccessRule(
            WindowsIdentity.GetCurrent().User!,
            FileSystemRights.FullControl,
            InheritanceFlags.ContainerInherit | InheritanceFlags.ObjectInherit,
            PropagationFlags.None,
            AccessControlType.Allow));
        restricted.SetAccessControl(onlyMe);

        Assert.True(await WriteAsync(Path.Combine("Private", "a.bin"), 0, wholeFile));

        AuthorizationRuleCollection rules = new FileInfo(directory.PathOf("Private", "a.bin"))
            .GetAccessControl()
            .GetAccessRules(includeExplicit: true, includeInherited: true, typeof(SecurityIdentifier));
        AuthorizationRule rule = Assert.Single(rules.Cast<AuthorizationRule>());
        Assert.True(rule.IsInherited);
        Assert.Equal(WindowsIdentity.GetCurrent().User, rule.IdentityReference);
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
    public void DeleteAbandonedPartialUploads_FileWrittenBeforeTheCutoff_IsDeleted()
    {
        string partialFile = directory.CreateFile(FileAttributes.Normal, cutoffUtc.AddMinutes(-1), ".uploads", "a.1");

        Assert.Equal(1, FileUploadTools.DeleteAbandonedPartialUploads(NullLogger.Instance, directory.FullPath, cutoffUtc));
        Assert.False(File.Exists(partialFile));
    }

    // An upload still running writes to its partial file
    [Fact]
    public void DeleteAbandonedPartialUploads_FileWrittenSinceTheCutoff_IsKept()
    {
        string partialFile = directory.CreateFile(FileAttributes.Normal, cutoffUtc.AddMinutes(1), ".uploads", "a.1");

        Assert.Equal(0, FileUploadTools.DeleteAbandonedPartialUploads(NullLogger.Instance, directory.FullPath, cutoffUtc));
        Assert.True(File.Exists(partialFile));
    }

    // The base file directory can be a whole drive, with much that has nothing to do with the site
    [Fact]
    public void DeleteAbandonedPartialUploads_FileElsewhere_IsKept()
    {
        string otherFile = directory.CreateFile(FileAttributes.Hidden, cutoffUtc.AddDays(-30), "a.1");
        string otherFileInACategory = directory.CreateFile(FileAttributes.Hidden, cutoffUtc.AddDays(-30), "Videos", "a.1");
        _ = directory.CreateFile(FileAttributes.Normal, cutoffUtc.AddDays(-30), ".uploads", "a.1");

        Assert.Equal(1, FileUploadTools.DeleteAbandonedPartialUploads(NullLogger.Instance, directory.FullPath, cutoffUtc));
        Assert.True(File.Exists(otherFile));
        Assert.True(File.Exists(otherFileInACategory));
    }

    [Fact]
    public void DeleteAbandonedPartialUploads_NothingUploadedYet_DeletesNothing()
    {
        Assert.Equal(0, FileUploadTools.DeleteAbandonedPartialUploads(NullLogger.Instance, directory.FullPath, cutoffUtc));
    }

    // A file that can't be deleted now is left for the next run, and doesn't stop the others
    [Fact]
    public void DeleteAbandonedPartialUploads_FileStillOpen_IsKeptAndTheOthersAreDeleted()
    {
        string openFile = directory.CreateFile(FileAttributes.Normal, cutoffUtc.AddDays(-1), ".uploads", "a.1");
        string otherFile = directory.CreateFile(FileAttributes.Normal, cutoffUtc.AddDays(-1), ".uploads", "b.1");
        using FileStream openStream = new(openFile, FileMode.Open, FileAccess.Read, FileShare.None);

        Assert.Equal(1, FileUploadTools.DeleteAbandonedPartialUploads(NullLogger.Instance, directory.FullPath, cutoffUtc));
        Assert.True(File.Exists(openFile));
        Assert.False(File.Exists(otherFile));
    }

    private string PartialPathOf(string fileName, int accountId = AccountId)
    {
        return FileUploadTools.GetPartialFilePath(directory.FullPath, directory.PathOf(fileName), accountId);
    }

    private async Task<bool> WriteAsync(string fileName, long offset, byte[] chunk, long totalSize = TotalSize, int accountId = AccountId)
    {
        await using MemoryStream content = new(chunk);
        return await WriteAsync(fileName, offset, content, totalSize, accountId);
    }

    private async Task<bool> WriteAsync(string fileName, long offset, Stream content, long totalSize = TotalSize, int accountId = AccountId)
    {
        return await FileUploadTools.WriteUploadChunkAsync(
            directory.PathOf(fileName),
            PartialPathOf(fileName, accountId),
            offset,
            totalSize,
            content,
            TestContext.Current.CancellationToken);
    }

    private async Task<int> StatusOfFailedWriteAsync(string fileName, long offset, byte[] chunk, long totalSize = TotalSize)
    {
        return (await FailedWriteAsync(fileName, offset, chunk, totalSize)).StatusCode;
    }

    private async Task<ApiException> FailedWriteAsync(string fileName, long offset, byte[] chunk, long totalSize = TotalSize)
    {
        return await Assert.ThrowsAsync<ApiException>(() => WriteAsync(fileName, offset, chunk, totalSize));
    }

    // One answer for every clash of an upload of "a.bin"; only the log reason tells them apart
    private static void AssertConflict(ApiException exception, string expectedLogReason)
    {
        Assert.Equal(StatusCodes.Status409Conflict, exception.StatusCode);
        Assert.Equal("'a.bin' can't be saved here: its name may be taken, or its upload was interrupted. Try another name, or upload it again.", exception.Message);
        Assert.Equal(expectedLogReason, exception.LogReason);
    }

    private static byte[] Bytes(int count, byte seed)
    {
        return Enumerable.Range(0, count).Select(index => (byte) (seed + index)).ToArray();
    }

    // A request whose connection breaks after these bytes
    private sealed class BreakingStream(byte[] bytes) : MemoryStream(bytes)
    {
        public override async Task CopyToAsync(Stream destination, int bufferSize, CancellationToken cancellationToken)
        {
            await base.CopyToAsync(destination, bufferSize, cancellationToken);
            throw new IOException("The connection broke.");
        }
    }
}
