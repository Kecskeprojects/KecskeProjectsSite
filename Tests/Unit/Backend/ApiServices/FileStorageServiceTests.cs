using Backend.ApiServices;
using Backend.Communication.Internal;
using Backend.Communication.Outgoing;
using Backend.Interface.SystemServices;
using Backend.Tools;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Constants;
using DatabaseORM.Interface.Service;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using NSubstitute;
using System.Security.AccessControl;
using System.Security.Principal;
using Tests.Common.Tools;
using Tests.Mocks.Media;

namespace Tests.Unit.Backend.ApiServices;

// The base file directory is a temp one with the categories "Videos" for Friends, with "Videos/Private" in it for Family,
// and "Open" with no roles (accessible to every logged-in account). The upload tests send the multipart body a browser's FormData
// sends: the "fileName" field, then the file part, with quoted names
public sealed class FileStorageServiceTests : IDisposable
{
    private const string Boundary = "test-boundary";

    private static readonly LoggedInAccount admin = new() { AccountId = 1, UserName = "kecske", Roles = ["Admin"] };
    private static readonly LoggedInAccount friend = new() { AccountId = 3, UserName = "zoli", Roles = ["Friends"] };
    private static readonly LoggedInAccount guest = new() { AccountId = 2, UserName = "anna", Roles = [] };

    private readonly TemporaryDirectory directory = new();
    private readonly List<FileDirectoryResource> rows =
    [
        new() { Path = "Videos", Roles = ["Friends"] },
        new() { Path = "Videos/Private", Roles = ["Family"] },
        new() { Path = "Open" },
    ];
    private readonly IMediaToolService tools = MediaToolFakes.MakingThumbnails();
    private readonly ThumbnailService thumbnailService;
    private readonly FileStorageService service;

    public FileStorageServiceTests()
    {
        _ = directory.CreateFileDirectory("Videos");
        _ = directory.CreateFileDirectory("Open");

        IFileDirectoryService fileDirectoryService = Substitute.For<IFileDirectoryService>();
        _ = fileDirectoryService.GetFileDirectoriesAsync().Returns(rows);

        IConfiguration configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { [ConfigurationKeys.BaseFileDirectoryKey] = directory.FullPath })
            .Build();

        thumbnailService = new ThumbnailService(NullLogger<ThumbnailService>.Instance, configuration, tools, Substitute.For<IHostApplicationLifetime>());
        service = new FileStorageService(NullLogger<FileStorageService>.Instance, configuration, fileDirectoryService, thumbnailService);
    }

    public void Dispose()
    {
        thumbnailService.Dispose();
        directory.Dispose();
    }

    #region GetFileDirectories, without a path: the categories
    [Fact]
    public async Task GetFileDirectories_WithoutAPath_ListsTheCategoriesAndCountsWhatTheAccountCanSee()
    {
        _ = WriteFile(1, "Videos", "a.mp4");
        _ = WriteFile(1, "Videos", "b.mp4");
        HideFile(WriteFile(1, "Videos", "c.mp4"), FileAttributes.Hidden);
        _ = directory.CreateFileDirectory("Videos", "2024", "Not counted");
        _ = directory.CreateFileDirectory("Videos", "Private");

        // Two files and "2024"; "Private" only for those who can access it
        Assert.Equal([("Open", 0), ("Videos", 3)], await CountsAsync(friend));
        Assert.Equal([("Open", 0), ("Videos", 4)], await CountsAsync(admin));
        Assert.Equal([("Open", 0)], await CountsAsync(guest));
    }

    [Fact]
    public async Task GetFileDirectories_FileDirectoryWithRoles_NamesThem()
    {
        _ = directory.CreateFileDirectory("Videos", "2024");
        _ = directory.CreateFileDirectory("Videos", "Private");

        List<FileDirectoryData> categories = await service.GetFileDirectories(admin);
        List<FileDirectoryData> fileDirectories = await service.GetFileDirectories(admin, new FileStorageTargetPathDetails("Videos"));

        Assert.Equal([("Open", ""), ("Videos", "Friends")], categories.Select(category => (category.Path, string.Join(", ", category.Roles))));
        Assert.Equal([("Videos/2024", ""), ("Videos/Private", "Family")], fileDirectories.Select(fileDirectory => (fileDirectory.Path, string.Join(", ", fileDirectory.Roles))));
    }

    // The base file directory can be a whole drive, which holds much that has nothing to do with the site
    [Fact]
    public async Task GetFileDirectories_WithoutAPath_LeavesOutTheFileDirectoriesThatArentShared()
    {
        _ = directory.CreateFileDirectory("Not shared");

        Assert.Equal(["Open", "Videos"], (await service.GetFileDirectories(admin)).Select(category => category.Name));
    }

    // Deleted or renamed by hand, or hidden: its row is still there
    [Fact]
    public async Task GetFileDirectories_CategoryMissingOrHidden_IsLeftOut()
    {
        rows.Add(new FileDirectoryResource { Path = "Deleted" });
        DirectoryInfo open = new(directory.PathOf("Open"));
        open.Attributes |= FileAttributes.Hidden;

        Assert.Equal(["Videos"], (await service.GetFileDirectories(friend)).Select(category => category.Name));
    }

    private async Task<IEnumerable<(string Name, int ItemCount)>> CountsAsync(LoggedInAccount account)
    {
        return (await service.GetFileDirectories(account)).Select(category => (category.Name, category.ItemCount));
    }
    #endregion

    #region GetFileDirectories, with a path
    [Fact]
    public async Task GetFileDirectories_CategoryFileDirectory_ListsItsVisibleFileDirectoriesOnly()
    {
        _ = WriteFile(1, "Videos", "a.mp4");
        _ = directory.CreateFileDirectory("Videos", "2024", "Summer");
        _ = WriteFile(1, "Videos", "2024", "b.mp4");
        HideFile(WriteFile(1, "Videos", "2024", "c.mp4"), FileAttributes.Hidden);
        HideFile(directory.CreateFileDirectory("Videos", ".thumbnails"), FileAttributes.Hidden);

        List<FileDirectoryData> fileDirectories = await service.GetFileDirectories(admin, new FileStorageTargetPathDetails("Videos"));

        FileDirectoryData fileDirectory = Assert.Single(fileDirectories);
        Assert.Equal("2024", fileDirectory.Name);
        Assert.Equal("Videos/2024", fileDirectory.Path);
        Assert.Equal(2, fileDirectory.ItemCount);
        Assert.Equal(DateTimeKind.Utc, fileDirectory.CreatedAtUtc.Kind);
    }

    [Fact]
    public async Task GetFileDirectories_RestrictedFileDirectory_IsListedAndCountedOnlyForThoseWhoCanAccessIt()
    {
        _ = directory.CreateFileDirectory("Videos", "2024", "Private");
        _ = directory.CreateFileDirectory("Videos", "Private");
        rows.Add(new FileDirectoryResource { Path = "Videos/2024/Private", Roles = ["Family"] });

        List<FileDirectoryData> forFriend = await service.GetFileDirectories(friend, new FileStorageTargetPathDetails("Videos"));
        List<FileDirectoryData> forAdmin = await service.GetFileDirectories(admin, new FileStorageTargetPathDetails("Videos"));

        Assert.Equal([("2024", 0)], forFriend.Select(fileDirectory => (fileDirectory.Name, fileDirectory.ItemCount)));
        Assert.Equal([("2024", 1), ("Private", 0)], forAdmin.Select(fileDirectory => (fileDirectory.Name, fileDirectory.ItemCount)));
    }

    // The site's account may not read everything on a drive, and one such file directory must not fail the whole list
    [Fact]
    public async Task GetFileDirectories_FileDirectoryTheServerMayNotRead_CountsItAsEmpty()
    {
        _ = directory.CreateFileDirectory("Videos", "2024", "Summer");
        DirectoryInfo closed = new(directory.PathOf("Videos", "2024"));
        DirectorySecurity security = closed.GetAccessControl();
        FileSystemAccessRule noListing = new(WindowsIdentity.GetCurrent().User!, FileSystemRights.ListDirectory, AccessControlType.Deny);
        security.AddAccessRule(noListing);
        closed.SetAccessControl(security);

        try
        {
            _ = Assert.Throws<UnauthorizedAccessException>(closed.GetDirectories);
            List<FileDirectoryData> fileDirectories = await service.GetFileDirectories(admin, new FileStorageTargetPathDetails("Videos"));
            Assert.Equal([("2024", 0)], fileDirectories.Select(fileDirectory => (fileDirectory.Name, fileDirectory.ItemCount)));
        }
        finally
        {
            _ = security.RemoveAccessRule(noListing);
            closed.SetAccessControl(security);
        }
    }

    [Fact]
    public async Task GetFileDirectories_RestrictedFileDirectoryOnThePath_Throws404()
    {
        _ = directory.CreateFileDirectory("Videos", "Private", "2024");

        ApiException exception = await Assert.ThrowsAsync<ApiException>(
            () => service.GetFileDirectories(friend, new FileStorageTargetPathDetails("Videos/Private")));

        AssertNoAccess(exception);
    }
    #endregion

    #region GetFiles
    [Fact]
    public async Task GetFiles_CategoryFileDirectory_ListsItsVisibleFilesOnly()
    {
        _ = WriteFile(1500, "Videos", "a.mp4");
        HideFile(WriteFile(1, "Videos", "hidden.mp4"), FileAttributes.Hidden);
        HideFile(WriteFile(1, "Videos", "desktop.ini"), FileAttributes.System);
        _ = directory.CreateFileDirectory("Videos", "2024");

        List<FileData> files = await service.GetFiles(admin, new FileStorageTargetPathDetails("Videos"));

        FileData file = Assert.Single(files);
        Assert.Equal("a.mp4", file.Name);
        Assert.Equal(".mp4", file.Extension);
        Assert.Equal(1500, file.SizeInBytes);
        Assert.Equal("Videos", file.FileDirectoryPath);
        Assert.Equal(DateTimeKind.Utc, file.CreatedAtUtc.Kind);
    }

    [Fact]
    public async Task GetFiles_VideoWhoseThumbnailWasntAskedFor_MayHaveOne()
    {
        _ = WriteFile(1, "Videos", "a.mp4");

        FileData file = Assert.Single(await service.GetFiles(admin, new FileStorageTargetPathDetails("Videos")));

        Assert.True(file.HasThumbnail);
        Assert.Null(file.LengthInSeconds);
        Assert.Null(file.Width);
    }

    // MediaToolFakes' ffprobe describes a minute-long 1080p video
    [Fact]
    public async Task GetFiles_VideoWhoseThumbnailWasMade_HasItsLengthAndSize()
    {
        _ = WriteFile(1, "Videos", "a.mp4");
        _ = await service.GetThumbnailPath(admin, new FileStorageTargetPathDetails("Videos"), "a.mp4", TestContext.Current.CancellationToken);

        FileData file = Assert.Single(await service.GetFiles(admin, new FileStorageTargetPathDetails("Videos")));

        Assert.True(file.HasThumbnail);
        Assert.Equal(60, file.LengthInSeconds);
        Assert.Equal(1920, file.Width);
        Assert.Equal(1080, file.Height);
    }

    // ffprobe gives a picture a length of 0.04 seconds
    [Fact]
    public async Task GetFiles_PictureWhoseThumbnailWasMade_HasNoLength()
    {
        _ = WriteFile(1, "Videos", "a.jpg");
        _ = await service.GetThumbnailPath(admin, new FileStorageTargetPathDetails("Videos"), "a.jpg", TestContext.Current.CancellationToken);

        FileData file = Assert.Single(await service.GetFiles(admin, new FileStorageTargetPathDetails("Videos")));

        Assert.Null(file.LengthInSeconds);
        Assert.Equal(1920, file.Width);
    }

    [Fact]
    public async Task GetFiles_VideoFfmpegFailedOn_HasNoThumbnail()
    {
        _ = tools.RunFfmpegAsync(Arg.Any<IEnumerable<string>>(), Arg.Any<CancellationToken>()).Returns(Task.CompletedTask);
        _ = WriteFile(1, "Videos", "a.mp4");
        _ = await Assert.ThrowsAsync<ApiException>(
            () => service.GetThumbnailPath(admin, new FileStorageTargetPathDetails("Videos"), "a.mp4", TestContext.Current.CancellationToken));

        FileData file = Assert.Single(await service.GetFiles(admin, new FileStorageTargetPathDetails("Videos")));

        Assert.False(file.HasThumbnail);
        Assert.Equal(60, file.LengthInSeconds);
    }

    [Theory]
    [InlineData("a.mp4", false)]
    [InlineData("notes.txt", true)]
    public async Task GetFiles_FfmpegUnavailableOrNotAVideo_HasNoThumbnail(string fileName, bool isAvailable)
    {
        _ = tools.IsAvailable.Returns(isAvailable);
        _ = WriteFile(1, "Videos", fileName);

        FileData file = Assert.Single(await service.GetFiles(admin, new FileStorageTargetPathDetails("Videos")));

        Assert.False(file.HasThumbnail);
    }

    [Fact]
    public async Task GetFiles_FileDirectoryInsideTheCategory_GivesItsPathWithSlashes()
    {
        _ = directory.CreateFileDirectory("Videos", "2024", "Summer");
        _ = WriteFile(1, "Videos", "2024", "Summer", "a.mp4");

        List<FileData> files = await service.GetFiles(admin, new FileStorageTargetPathDetails("Videos/2024/Summer"));

        Assert.Equal("Videos/2024/Summer", Assert.Single(files).FileDirectoryPath);
    }

    [Fact]
    public async Task GetFiles_NoRoleForTheCategory_Throws404()
    {
        ApiException exception = await Assert.ThrowsAsync<ApiException>(
            () => service.GetFiles(guest, new FileStorageTargetPathDetails("Videos")));

        AssertNoAccess(exception);
    }

    // The restriction lies deeper than the category, so the whole path has to be checked
    [Theory]
    [InlineData("Videos/Private")]
    [InlineData("videos/private")]
    [InlineData("Videos/Private/2024")]
    public async Task GetFiles_RestrictedFileDirectoryOnThePath_Throws404(string fileDirectory)
    {
        _ = directory.CreateFileDirectory("Videos", "Private", "2024");

        ApiException exception = await Assert.ThrowsAsync<ApiException>(
            () => service.GetFiles(friend, new FileStorageTargetPathDetails(fileDirectory)));

        AssertNoAccess(exception);
        Assert.Empty(await service.GetFiles(admin, new FileStorageTargetPathDetails(fileDirectory)));
    }

    // These pass the access check as another file directory, and Windows would open "Private" for them
    [Theory]
    [InlineData("Videos/Private.")]
    [InlineData("Videos/2024/../Private")]
    [InlineData("Open/../Videos/Private")]
    [InlineData("Videos/Private::$INDEX_ALLOCATION")]
    public async Task GetFiles_AnotherSpellingOfARestrictedFileDirectory_Throws404(string fileDirectory)
    {
        _ = directory.CreateFileDirectory("Videos", "2024");
        _ = directory.CreateFileDirectory("Videos", "Private");

        ApiException exception = await Assert.ThrowsAsync<ApiException>(
            () => service.GetFiles(friend, new FileStorageTargetPathDetails(fileDirectory)));

        AssertNoAccess(exception);
    }

    // The base file directory can be a whole drive: what isn't shared stays closed, to an admin too
    [Fact]
    public async Task GetFiles_FileDirectoryThatIsntShared_Throws404()
    {
        _ = directory.CreateFileDirectory("Not shared");

        ApiException exception = await Assert.ThrowsAsync<ApiException>(
            () => service.GetFiles(admin, new FileStorageTargetPathDetails("Not shared")));

        AssertNoAccess(exception);
    }

    // The listing leaves them out, so they aren't accessible by their paths either, nor what is inside them
    [Theory]
    [InlineData("Videos/.thumbnails")]
    [InlineData("Videos/.thumbnails/2024")]
    [InlineData("Open")]
    public async Task GetFiles_HiddenFileDirectoryOnThePath_Throws404(string fileDirectory)
    {
        _ = directory.CreateFileDirectory("Videos", ".thumbnails", "2024");
        _ = WriteFile(1, "Videos", ".thumbnails", "a.jpg");
        _ = WriteFile(1, "Open", "readme.txt");
        HideFile(directory.PathOf("Videos", ".thumbnails"), FileAttributes.Hidden);
        HideFile(directory.PathOf("Open"), FileAttributes.Hidden);

        ApiException exception = await Assert.ThrowsAsync<ApiException>(
            () => service.GetFiles(admin, new FileStorageTargetPathDetails(fileDirectory)));

        AssertNoAccess(exception);
    }

    [Fact]
    public async Task GetFiles_CategoryWithoutRoles_IsAccessibleToEveryAccount()
    {
        _ = WriteFile(1, "Open", "readme.txt");

        _ = Assert.Single(await service.GetFiles(guest, new FileStorageTargetPathDetails("Open")));
    }
    #endregion

    #region GetFileRoute
    [Theory]
    [InlineData("a.mp4")]
    [InlineData("A.MP4")]
    public async Task GetFileRoute_NameOfAFile_FindsItInAnyCase(string name)
    {
        string video = WriteFile(5, "Videos", "a.mp4");

        string route = await service.GetFileRoute(admin, new FileStorageTargetPathDetails("Videos"), name);

        Assert.Equal(video, route, ignoreCase: true);
    }

    // The listing skips hidden files, so knowing a hidden file's name must not be enough to download it
    [Fact]
    public async Task GetFileRoute_HiddenFile_Throws404()
    {
        HideFile(WriteFile(5, "Videos", "secret.mp4"), FileAttributes.Hidden);

        ApiException exception = await Assert.ThrowsAsync<ApiException>(
            () => service.GetFileRoute(admin, new FileStorageTargetPathDetails("Videos"), "secret.mp4"));

        AssertNoAccess(exception, "the file is hidden or a system one");
    }

    [Fact]
    public async Task GetFileRoute_FileInARestrictedFileDirectory_Throws404()
    {
        _ = directory.CreateFileDirectory("Videos", "Private");
        _ = WriteFile(5, "Videos", "Private", "a.mp4");

        ApiException exception = await Assert.ThrowsAsync<ApiException>(
            () => service.GetFileRoute(friend, new FileStorageTargetPathDetails("Videos/Private"), "a.mp4"));

        AssertNoAccess(exception);
    }

    // A file directory isn't a file, so it counts as missing
    [Theory]
    [InlineData("missing.mp4")]
    [InlineData("2024")]
    public async Task GetFileRoute_NoFileOfThatName_Throws404(string name)
    {
        _ = directory.CreateFileDirectory("Videos", "2024");

        ApiException exception = await Assert.ThrowsAsync<ApiException>(
            () => service.GetFileRoute(admin, new FileStorageTargetPathDetails("Videos"), name));

        AssertNoAccess(exception, "no file in the file directory has this name");
    }

    // The name comes from the client, so it must not lead out of the file directory the access was checked on
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("..")]
    [InlineData(@"..\secret.txt")]
    [InlineData("../secret.txt")]
    [InlineData(@"Private\a.mp4")]
    [InlineData("Private/a.mp4")]
    [InlineData(@"C:\Windows\win.ini")]
    [InlineData("a.mp4::$DATA")]
    public async Task GetFileRoute_NotAPlainFileName_Throws400(string? name)
    {
        _ = WriteFile(5, "secret.txt");
        _ = WriteFile(5, "Videos", "a.mp4");
        _ = directory.CreateFileDirectory("Videos", "Private");
        _ = WriteFile(5, "Videos", "Private", "a.mp4");

        ApiException exception = await Assert.ThrowsAsync<ApiException>(
            () => service.GetFileRoute(friend, new FileStorageTargetPathDetails("Videos"), name));

        Assert.Equal(StatusCodes.Status400BadRequest, exception.StatusCode);
    }
    #endregion

    #region SaveViaMultipartReaderAsync
    [Fact]
    public async Task SaveViaMultipartReaderAsync_WholeFileInOneRequest_SavesIt()
    {
        byte[] bytes = [1, 2, 3, 4, 5];

        bool isComplete = await UploadAsync(admin, "Videos", 0, bytes.Length, FileNameField("a.bin"), FilePart(bytes));

        Assert.True(isComplete);
        Assert.Equal(bytes, await File.ReadAllBytesAsync(directory.PathOf("Videos", "a.bin"), TestContext.Current.CancellationToken));
    }

    [Fact]
    public async Task SaveViaMultipartReaderAsync_TwoChunks_SavesTheFileAfterTheSecond()
    {
        byte[] bytes = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

        bool firstComplete = await UploadAsync(admin, "Videos", 0, bytes.Length, FileNameField("a.bin"), FilePart(bytes[..5]));
        bool secondComplete = await UploadAsync(admin, "Videos", 5, bytes.Length, FileNameField("a.bin"), FilePart(bytes[5..]));

        Assert.False(firstComplete);
        Assert.True(secondComplete);
        Assert.Equal(bytes, await File.ReadAllBytesAsync(directory.PathOf("Videos", "a.bin"), TestContext.Current.CancellationToken));
    }

    // Each account has its own partial file, so another account's upload of the same name neither continues nor replaces it
    [Fact]
    public async Task SaveViaMultipartReaderAsync_TwoAccountsUploadingTheSameName_KeepTheirOwnPartialFiles()
    {
        byte[] adminBytes = [1, 2, 3, 4, 5, 6];
        byte[] friendBytes = [9, 8, 7, 6, 5, 4];

        _ = await UploadAsync(admin, "Videos", 0, adminBytes.Length, FileNameField("a.bin"), FilePart(adminBytes[..3]));
        _ = await UploadAsync(friend, "Videos", 0, friendBytes.Length, FileNameField("a.bin"), FilePart(friendBytes[..3]));
        bool adminComplete = await UploadAsync(admin, "Videos", 3, adminBytes.Length, FileNameField("a.bin"), FilePart(adminBytes[3..]));

        Assert.True(adminComplete);
        Assert.Equal(adminBytes, await File.ReadAllBytesAsync(directory.PathOf("Videos", "a.bin"), TestContext.Current.CancellationToken));
        Assert.Equal(friendBytes[..3], await File.ReadAllBytesAsync(FileUploadTools.GetPartialFilePath(directory.FullPath, directory.PathOf("Videos", "a.bin"), friend.AccountId), TestContext.Current.CancellationToken));
    }

    // A part without a Content-Disposition header is neither a field nor a file, and a field other than fileName is ignored
    [Fact]
    public async Task SaveViaMultipartReaderAsync_OtherParts_AreSkipped()
    {
        byte[] bytes = [1, 2, 3];
        const string PartWithoutDisposition = "Content-Type: text/plain\r\n\r\nstray text";
        const string OtherField = "Content-Disposition: form-data; name=\"comment\"\r\n\r\nb.bin";

        bool isComplete = await UploadAsync(admin, "Videos", 0, bytes.Length, PartWithoutDisposition, FileNameField("a.bin"), OtherField, FilePart(bytes));

        Assert.True(isComplete);
        Assert.Equal(["a.bin"], Directory.EnumerateFileSystemEntries(directory.PathOf("Videos")).Select(Path.GetFileName));
        Assert.Equal(bytes, await File.ReadAllBytesAsync(directory.PathOf("Videos", "a.bin"), TestContext.Current.CancellationToken));
    }

    [Fact]
    public async Task SaveViaMultipartReaderAsync_FileBeforeItsName_Throws400()
    {
        Assert.Equal(
            StatusCodes.Status400BadRequest,
            await StatusOfFailedUploadAsync(admin, "Videos", FilePart([1, 2, 3]), FileNameField("a.bin")));
    }

    [Fact]
    public async Task SaveViaMultipartReaderAsync_TwoFilesInOneRequest_Throws400()
    {
        Assert.Equal(
            StatusCodes.Status400BadRequest,
            await StatusOfFailedUploadAsync(admin, "Videos", FileNameField("a.bin"), FilePart([1, 2, 3]), FilePart([4, 5, 6])));
    }

    [Fact]
    public async Task SaveViaMultipartReaderAsync_NoFilePart_Throws400()
    {
        Assert.Equal(StatusCodes.Status400BadRequest, await StatusOfFailedUploadAsync(admin, "Videos", FileNameField("a.bin")));
    }

    // The file name comes from the client, so it must not point outside the file directory
    [Fact]
    public async Task SaveViaMultipartReaderAsync_FileNameWithAPath_Throws400AndWritesNothingOutside()
    {
        Assert.Equal(
            StatusCodes.Status400BadRequest,
            await StatusOfFailedUploadAsync(admin, "Videos", FileNameField(@"..\Open\a.bin"), FilePart([1, 2, 3])));
        Assert.Empty(Directory.EnumerateFileSystemEntries(directory.PathOf("Open")));
    }

    [Fact]
    public async Task SaveViaMultipartReaderAsync_NoRoleForTheCategory_Throws404AndWritesNothing()
    {
        Assert.Equal(
            StatusCodes.Status404NotFound,
            await StatusOfFailedUploadAsync(guest, "Videos", FileNameField("a.bin"), FilePart([1, 2, 3])));
        Assert.Empty(Directory.EnumerateFileSystemEntries(directory.PathOf("Videos")));
    }

    [Fact]
    public async Task SaveViaMultipartReaderAsync_RestrictedFileDirectory_Throws404AndWritesNothing()
    {
        string restricted = directory.CreateFileDirectory("Videos", "Private");

        Assert.Equal(
            StatusCodes.Status404NotFound,
            await StatusOfFailedUploadAsync(friend, "Videos/Private", FileNameField("a.bin"), FilePart([1, 2, 3])));
        Assert.Empty(Directory.EnumerateFileSystemEntries(restricted));
    }

    [Fact]
    public async Task SaveViaMultipartReaderAsync_HiddenFileDirectory_Throws404AndWritesNothing()
    {
        string hidden = directory.CreateFileDirectory("Videos", ".thumbnails");
        HideFile(hidden, FileAttributes.Hidden);

        Assert.Equal(
            StatusCodes.Status404NotFound,
            await StatusOfFailedUploadAsync(admin, "Videos/.thumbnails", FileNameField("a.bin"), FilePart([1, 2, 3])));
        Assert.Empty(Directory.EnumerateFileSystemEntries(hidden));
    }
    #endregion

    private string WriteFile(int size, params string[] parts)
    {
        string path = directory.PathOf(parts);
        File.WriteAllBytes(path, new byte[size]);
        return path;
    }

    private static void HideFile(string path, FileAttributes attribute)
    {
        File.SetAttributes(path, File.GetAttributes(path) | attribute);
    }

    // Every refusal answers alike, so typed paths map nothing out; only the log reason tells them apart
    private static void AssertNoAccess(ApiException exception, string? expectedLogReason = null)
    {
        Assert.Equal(StatusCodes.Status404NotFound, exception.StatusCode);
        Assert.Equal("This file or directory does not exist, or you have no access to it.", exception.Message);
        if (expectedLogReason is not null)
        {
            Assert.Equal(expectedLogReason, exception.LogReason);
        }
    }

    private static string FileNameField(string fileName)
    {
        return $"Content-Disposition: form-data; name=\"fileName\"\r\n\r\n{fileName}";
    }

    private static string FilePart(byte[] bytes)
    {
        // Latin-1 keeps every byte as one character, so the body can be built as text
        string content = System.Text.Encoding.Latin1.GetString(bytes);
        return $"Content-Disposition: form-data; name=\"file\"; filename=\"blob\"\r\nContent-Type: application/octet-stream\r\n\r\n{content}";
    }

    private async Task<bool> UploadAsync(LoggedInAccount account, string fileDirectory, long offset, long totalSize, params string[] parts)
    {
        string body = string.Concat(parts.Select(part => $"--{Boundary}\r\n{part}\r\n")) + $"--{Boundary}--\r\n";
        await using MemoryStream content = new(System.Text.Encoding.Latin1.GetBytes(body));

        return await service.SaveViaMultipartReaderAsync(
            account,
            new FileStorageTargetPathDetails(fileDirectory),
            offset,
            totalSize,
            Boundary,
            content,
            TestContext.Current.CancellationToken);
    }

    private async Task<int> StatusOfFailedUploadAsync(LoggedInAccount account, string fileDirectory, params string[] parts)
    {
        ApiException exception = await Assert.ThrowsAsync<ApiException>(() => UploadAsync(account, fileDirectory, 0, 3, parts));
        return exception.StatusCode;
    }
}
