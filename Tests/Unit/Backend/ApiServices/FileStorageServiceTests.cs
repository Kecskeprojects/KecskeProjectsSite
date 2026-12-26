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
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Time.Testing;
using NSubstitute;
using System.Security.AccessControl;
using System.Security.Principal;
using Tests.Common.Tools;
using Tests.Mocks.Media;

namespace Tests.Unit.Backend.ApiServices;

// Each method has one refusal, which shows that it asks FileAccessTools at all; the cases are in FileAccessToolsTests.
// The base file directory is a temp one with the categories "Videos" for Friends, with "Videos/Private" in it for Family,
// and "Open" with no roles (accessible to every logged-in account). The settings also allow "Music"
public sealed class FileStorageServiceTests : IDisposable
{
    private static readonly LoggedInAccount admin = new() { AccountId = 1, UserName = "kecske", Roles = ["Admin"] };
    private static readonly LoggedInAccount friend = new() { AccountId = 3, UserName = "zoli", Roles = ["Friends"] };
    private static readonly LoggedInAccount guest = new() { AccountId = 2, UserName = "anna", Roles = [] };

    private const string NotAllowed = "the path isn't inside a shared category that the settings allow";

    private readonly TemporaryDirectory directory = new();
    private readonly FakeTimeProvider clock = new(new DateTimeOffset(2026, 12, 23, 12, 0, 0, TimeSpan.Zero));
    private readonly List<FileDirectoryResource> rows =
    [
        new() { Path = "Videos", Roles = ["Friends"] },
        new() { Path = "Videos/Private", Roles = ["Family"] },
        new() { Path = "Open" },
    ];
    private readonly IMediaToolService tools = MediaToolFakes.MakingThumbnails();
    private readonly IFileDirectoryService fileDirectoryService = Substitute.For<IFileDirectoryService>();
    private readonly IConfiguration configuration;
    private readonly ThumbnailService thumbnailService;
    private readonly FileStorageService service;

    public FileStorageServiceTests()
    {
        _ = directory.CreateFileDirectory("Videos");
        _ = directory.CreateFileDirectory("Open");

        _ = fileDirectoryService.GetFileDirectoryRowsAsync().Returns(rows);

        configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                [ConfigurationKeys.BaseFileDirectoryKey] = directory.FullPath,
                [$"{ConfigurationKeys.AllowedCategoriesKey}:0"] = "Videos",
                [$"{ConfigurationKeys.AllowedCategoriesKey}:1"] = "Open",
                [$"{ConfigurationKeys.AllowedCategoriesKey}:2"] = "Music",
                [ConfigurationKeys.MaxUploadSizeInGBKey] = "1",
                [ConfigurationKeys.MaxDriveUsageInPercentKey] = "100",
            })
            .Build();

        thumbnailService = new ThumbnailService(NullLogger<ThumbnailService>.Instance, configuration, tools);
        service = new FileStorageService(NullLogger<FileStorageService>.Instance, configuration, fileDirectoryService, thumbnailService, clock);
    }

    public void Dispose()
    {
        thumbnailService.Dispose();
        directory.Dispose();
    }

    #region GetFileDirectoriesAsync, without a path: the categories
    [Fact]
    public async Task GetFileDirectoriesAsync_WithoutAPath_ListsTheCategoriesAndCountsWhatTheAccountCanSee()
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
    public async Task GetFileDirectoriesAsync_FileDirectoryWithRoles_NamesThemOnlyForAnAdmin()
    {
        _ = directory.CreateFileDirectory("Videos", "2024");
        _ = directory.CreateFileDirectory("Videos", "Private");

        List<FileDirectoryData> categories = await service.GetFileDirectoriesAsync(admin);
        List<FileDirectoryData> fileDirectories = await service.GetFileDirectoriesAsync(admin, "Videos");

        Assert.Equal([("Open", ""), ("Videos", "Friends")], categories.Select(category => (category.Path, string.Join(", ", category.Roles!))));
        Assert.Equal([("Videos/2024", ""), ("Videos/Private", "Family")], fileDirectories.Select(fileDirectory => (fileDirectory.Path, string.Join(", ", fileDirectory.Roles!))));
        Assert.All(await service.GetFileDirectoriesAsync(friend), category => Assert.Null(category.Roles));
    }

    // The base file directory can be a whole drive, which holds much that has nothing to do with the site
    [Fact]
    public async Task GetFileDirectoriesAsync_WithoutAPath_LeavesOutTheFileDirectoriesThatArentShared()
    {
        _ = directory.CreateFileDirectory("Not shared");

        Assert.Equal(["Open", "Videos"], (await service.GetFileDirectoriesAsync(admin)).Select(category => category.Name));
    }

    // Also for an admin, and although it has a row
    [Fact]
    public async Task CategoryTheSettingsDontAllow_IsNeitherListedNorAccessible()
    {
        _ = directory.CreateFileDirectory("Secret", "Inside");
        rows.Add(new FileDirectoryResource { Path = "Secret" });

        Assert.Equal(["Open", "Videos"], (await service.GetFileDirectoriesAsync(admin)).Select(category => category.Name));
        NoAccess.AssertRefusal(await Assert.ThrowsAsync<ApiException>(() => service.GetFileDirectoriesAsync(admin, "Secret")), NotAllowed);
        NoAccess.AssertRefusal(await Assert.ThrowsAsync<ApiException>(() => service.GetFilesAsync(admin, "Secret/Inside")), NotAllowed);
    }

    // Deleted or renamed by hand, or hidden: its row is still there
    [Fact]
    public async Task GetFileDirectoriesAsync_CategoryMissingOrHidden_IsLeftOut()
    {
        rows.Add(new FileDirectoryResource { Path = "Music" });
        DirectoryInfo open = new(directory.PathOf("Open"));
        open.Attributes |= FileAttributes.Hidden;

        Assert.Equal(["Videos"], (await service.GetFileDirectoriesAsync(friend)).Select(category => category.Name));
    }

    private async Task<IEnumerable<(string Name, int ItemCount)>> CountsAsync(LoggedInAccount account)
    {
        return (await service.GetFileDirectoriesAsync(account)).Select(category => (category.Name, category.ItemCount));
    }
    #endregion

    #region GetFileDirectoriesAsync, with a path
    [Fact]
    public async Task GetFileDirectoriesAsync_CategoryFileDirectory_ListsItsVisibleFileDirectoriesOnly()
    {
        _ = WriteFile(1, "Videos", "a.mp4");
        _ = directory.CreateFileDirectory("Videos", "2024", "Summer");
        _ = WriteFile(1, "Videos", "2024", "b.mp4");
        HideFile(WriteFile(1, "Videos", "2024", "c.mp4"), FileAttributes.Hidden);
        HideFile(directory.CreateFileDirectory("Videos", ".thumbnails"), FileAttributes.Hidden);

        List<FileDirectoryData> fileDirectories = await service.GetFileDirectoriesAsync(admin, "Videos");

        FileDirectoryData fileDirectory = Assert.Single(fileDirectories);
        Assert.Equal("2024", fileDirectory.Name);
        Assert.Equal("Videos/2024", fileDirectory.Path);
        Assert.Equal(2, fileDirectory.ItemCount);
        Assert.Equal(DateTimeKind.Utc, fileDirectory.CreatedAtUtc.Kind);
    }

    [Fact]
    public async Task GetFileDirectoriesAsync_RestrictedFileDirectory_IsListedAndCountedOnlyForThoseWhoCanAccessIt()
    {
        _ = directory.CreateFileDirectory("Videos", "2024", "Private");
        _ = directory.CreateFileDirectory("Videos", "Private");
        rows.Add(new FileDirectoryResource { Path = "Videos/2024/Private", Roles = ["Family"] });

        List<FileDirectoryData> forFriend = await service.GetFileDirectoriesAsync(friend, "Videos");
        List<FileDirectoryData> forAdmin = await service.GetFileDirectoriesAsync(admin, "Videos");

        Assert.Equal([("2024", 0)], forFriend.Select(fileDirectory => (fileDirectory.Name, fileDirectory.ItemCount)));
        Assert.Equal([("2024", 1), ("Private", 0)], forAdmin.Select(fileDirectory => (fileDirectory.Name, fileDirectory.ItemCount)));
    }

    // The site's account may not read everything on a drive, and one such file directory must not fail the whole list
    [Fact]
    public async Task GetFileDirectoriesAsync_FileDirectoryTheServerMayNotRead_CountsItAsEmpty()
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
            List<FileDirectoryData> fileDirectories = await service.GetFileDirectoriesAsync(admin, "Videos");
            Assert.Equal([("2024", 0)], fileDirectories.Select(fileDirectory => (fileDirectory.Name, fileDirectory.ItemCount)));
        }
        finally
        {
            _ = security.RemoveAccessRule(noListing);
            closed.SetAccessControl(security);
        }
    }

    [Fact]
    public async Task GetFileDirectoriesAsync_RestrictedFileDirectoryOnThePath_Throws404()
    {
        _ = directory.CreateFileDirectory("Videos", "Private", "2024");

        ApiException exception = await Assert.ThrowsAsync<ApiException>(
            () => service.GetFileDirectoriesAsync(friend, "Videos/Private"));

        NoAccess.AssertRefusal(exception);
    }
    #endregion

    #region GetFilesAsync
    [Fact]
    public async Task GetFilesAsync_CategoryFileDirectory_ListsItsVisibleFilesOnly()
    {
        _ = WriteFile(1500, "Videos", "a.mp4");
        HideFile(WriteFile(1, "Videos", "hidden.mp4"), FileAttributes.Hidden);
        HideFile(WriteFile(1, "Videos", "desktop.ini"), FileAttributes.System);
        _ = directory.CreateFileDirectory("Videos", "2024");

        List<FileData> files = await service.GetFilesAsync(admin, "Videos");

        FileData file = Assert.Single(files);
        Assert.Equal("a.mp4", file.Name);
        Assert.Equal(".mp4", file.Extension);
        Assert.Equal(1500, file.SizeInBytes);
        Assert.Equal("Videos", file.FileDirectoryPath);
        Assert.Equal(DateTimeKind.Utc, file.CreatedAtUtc.Kind);
    }

    [Fact]
    public async Task GetFilesAsync_VideoWhoseThumbnailWasntAskedFor_MayHaveOne()
    {
        _ = WriteFile(1, "Videos", "a.mp4");

        FileData file = Assert.Single(await service.GetFilesAsync(admin, "Videos"));

        Assert.True(file.HasThumbnail);
        Assert.Null(file.LengthInSeconds);
        Assert.Null(file.Width);
    }

    // ffprobe gives a picture a length of 0.04 seconds
    [Fact]
    public async Task GetFilesAsync_PictureWhoseThumbnailWasMade_HasNoLength()
    {
        _ = WriteFile(1, "Videos", "a.jpg");
        _ = await service.GetThumbnailPathAsync(admin, "Videos", "a.jpg", TestContext.Current.CancellationToken);

        FileData file = Assert.Single(await service.GetFilesAsync(admin, "Videos"));

        Assert.Null(file.LengthInSeconds);
        Assert.Equal(1920, file.Width);
    }

    [Fact]
    public async Task GetFilesAsync_VideoFfmpegFailedOn_HasNoThumbnail()
    {
        _ = tools.RunFfmpegAsync(Arg.Any<IEnumerable<string>>()).Returns(Task.CompletedTask);
        _ = WriteFile(1, "Videos", "a.mp4");
        _ = await Assert.ThrowsAsync<ApiException>(
            () => service.GetThumbnailPathAsync(admin, "Videos", "a.mp4", TestContext.Current.CancellationToken));

        FileData file = Assert.Single(await service.GetFilesAsync(admin, "Videos"));

        Assert.False(file.HasThumbnail);
        Assert.Equal(60, file.LengthInSeconds);
    }

    [Theory]
    [InlineData("a.mp4", false)]
    [InlineData("notes.txt", true)]
    public async Task GetFilesAsync_FfmpegUnavailableOrNotAVideo_HasNoThumbnail(string fileName, bool isAvailable)
    {
        _ = tools.IsAvailable.Returns(isAvailable);
        _ = WriteFile(1, "Videos", fileName);

        FileData file = Assert.Single(await service.GetFilesAsync(admin, "Videos"));

        Assert.False(file.HasThumbnail);
    }

    [Fact]
    public async Task GetFilesAsync_FileDirectoryInsideTheCategory_GivesItsPathWithSlashes()
    {
        _ = directory.CreateFileDirectory("Videos", "2024", "Summer");
        _ = WriteFile(1, "Videos", "2024", "Summer", "a.mp4");

        List<FileData> files = await service.GetFilesAsync(admin, "Videos/2024/Summer");

        Assert.Equal("Videos/2024/Summer", Assert.Single(files).FileDirectoryPath);
    }

    [Fact]
    public async Task GetFilesAsync_RestrictedFileDirectoryOnThePath_Throws404()
    {
        _ = directory.CreateFileDirectory("Videos", "Private", "2024");

        ApiException exception = await Assert.ThrowsAsync<ApiException>(
            () => service.GetFilesAsync(friend, "Videos/Private/2024"));

        NoAccess.AssertRefusal(exception);
    }
    #endregion

    #region GetFileAsync
    [Theory]
    [InlineData("a.mp4")]
    [InlineData("A.MP4")]
    public async Task GetFileAsync_NameOfAFile_FindsItInAnyCase(string name)
    {
        string video = WriteFile(5, "Videos", "a.mp4");

        FileInfo file = await service.GetFileAsync(admin, "Videos", name);

        Assert.Equal(video, file.FullName, ignoreCase: true);
    }

    // The listing skips hidden files, so knowing a hidden file's name must not be enough to download it
    [Fact]
    public async Task GetFileAsync_HiddenFile_Throws404()
    {
        HideFile(WriteFile(5, "Videos", "secret.mp4"), FileAttributes.Hidden);

        ApiException exception = await Assert.ThrowsAsync<ApiException>(
            () => service.GetFileAsync(admin, "Videos", "secret.mp4"));

        NoAccess.AssertRefusal(exception, "the file is hidden or a system one");
    }

    [Fact]
    public async Task GetFileAsync_FileInARestrictedFileDirectory_Throws404()
    {
        _ = directory.CreateFileDirectory("Videos", "Private");
        _ = WriteFile(5, "Videos", "Private", "a.mp4");

        ApiException exception = await Assert.ThrowsAsync<ApiException>(
            () => service.GetFileAsync(friend, "Videos/Private", "a.mp4"));

        NoAccess.AssertRefusal(exception);
    }

    // A file directory isn't a file, so it counts as missing
    [Theory]
    [InlineData("missing.mp4")]
    [InlineData("2024")]
    public async Task GetFileAsync_NoFileOfThatName_Throws404(string name)
    {
        _ = directory.CreateFileDirectory("Videos", "2024");

        ApiException exception = await Assert.ThrowsAsync<ApiException>(
            () => service.GetFileAsync(admin, "Videos", name));

        NoAccess.AssertRefusal(exception, "no file in the file directory has this name");
    }

    // The name comes from the client, so it must not lead out of the file directory the access was checked on
    [Fact]
    public async Task GetFileAsync_NotAPlainFileName_Throws400()
    {
        _ = WriteFile(5, "secret.txt");

        ApiException exception = await Assert.ThrowsAsync<ApiException>(
            () => service.GetFileAsync(friend, "Videos", "../secret.txt"));

        Assert.Equal(StatusCodes.Status400BadRequest, exception.StatusCode);
    }
    #endregion

    #region SaveUploadChunkAsync
    [Fact]
    public async Task SaveUploadChunkAsync_WholeFileInOneRequest_SavesIt()
    {
        byte[] bytes = [1, 2, 3, 4, 5];

        bool isComplete = await UploadAsync(admin, "Videos", "a.bin", 0, bytes.Length, bytes);

        Assert.True(isComplete);
        Assert.Equal(bytes, await File.ReadAllBytesAsync(directory.PathOf("Videos", "a.bin"), TestContext.Current.CancellationToken));
    }

    // Each account has its own partial file, so another account's upload of the same name neither continues nor replaces it
    [Fact]
    public async Task SaveUploadChunkAsync_TwoAccountsUploadingTheSameName_KeepTheirOwnPartialFiles()
    {
        byte[] adminBytes = [1, 2, 3, 4, 5, 6];
        byte[] friendBytes = [9, 8, 7, 6, 5, 4];

        _ = await UploadAsync(admin, "Videos", "a.bin", 0, adminBytes.Length, adminBytes[..3]);
        _ = await UploadAsync(friend, "Videos", "a.bin", 0, friendBytes.Length, friendBytes[..3]);
        bool adminComplete = await UploadAsync(admin, "Videos", "a.bin", 3, adminBytes.Length, adminBytes[3..]);

        Assert.True(adminComplete);
        Assert.Equal(adminBytes, await File.ReadAllBytesAsync(directory.PathOf("Videos", "a.bin"), TestContext.Current.CancellationToken));
        Assert.Equal(friendBytes[..3], await File.ReadAllBytesAsync(FileUploadTools.GetPartialFilePath(directory.FullPath, directory.PathOf("Videos", "a.bin"), friend.AccountId), TestContext.Current.CancellationToken));
    }

    // An upload still running has written to its partial file within a day. The chunks after the first look for nothing
    [Fact]
    public async Task SaveUploadChunkAsync_FirstChunk_DeletesThePartialFilesNobodyWroteToForADay()
    {
        DateTime dayAgoUtc = clock.GetUtcNow().UtcDateTime.AddDays(-1);
        string abandoned = directory.CreateFile(FileAttributes.Normal, dayAgoUtc.AddMinutes(-1), ".uploads", "a.1");
        string running = directory.CreateFile(FileAttributes.Normal, dayAgoUtc.AddMinutes(1), ".uploads", "b.1");

        _ = await UploadAsync(admin, "Videos", "a.bin", 0, 6, [1, 2, 3]);

        Assert.False(File.Exists(abandoned));
        Assert.True(File.Exists(running));

        abandoned = directory.CreateFile(FileAttributes.Normal, dayAgoUtc.AddMinutes(-1), ".uploads", "a.1");
        Assert.True(await UploadAsync(admin, "Videos", "a.bin", 3, 6, [4, 5, 6]));
        Assert.True(File.Exists(abandoned));
    }

    [Fact]
    public async Task SaveUploadChunkAsync_FileOverTheLimit_Throws413AndWritesNothing()
    {
        ApiException exception = await Assert.ThrowsAsync<ApiException>(() => UploadAsync(admin, "Videos", "a.bin", 0, (1024L * 1024 * 1024) + 1, [1, 2, 3]));

        Assert.Equal(StatusCodes.Status413PayloadTooLarge, exception.StatusCode);
        Assert.False(Directory.Exists(directory.PathOf(".uploads")));
    }

    // Every drive is at least 0% full
    [Fact]
    public async Task SaveUploadChunkAsync_DriveFull_StartsNoUploadButFinishesTheStartedOne()
    {
        _ = await UploadAsync(admin, "Videos", "a.bin", 0, 6, [1, 2, 3]);
        configuration[ConfigurationKeys.MaxDriveUsageInPercentKey] = "0";

        ApiException exception = await Assert.ThrowsAsync<ApiException>(() => UploadAsync(admin, "Videos", "b.bin", 0, 6, [1, 2, 3]));

        Assert.Equal(StatusCodes.Status507InsufficientStorage, exception.StatusCode);
        Assert.True(await UploadAsync(admin, "Videos", "a.bin", 3, 6, [4, 5, 6]));
    }

    // The file name comes from the client, so it must not point outside the file directory
    [Fact]
    public async Task SaveUploadChunkAsync_FileNameWithAPath_Throws400AndWritesNothingOutside()
    {
        Assert.Equal(
            StatusCodes.Status400BadRequest,
            await StatusOfFailedUploadAsync(admin, "Videos", @"..\Open\a.bin"));
        Assert.Empty(Directory.EnumerateFileSystemEntries(directory.PathOf("Open")));
    }

    [Fact]
    public async Task SaveUploadChunkAsync_RestrictedFileDirectory_Throws404AndWritesNothing()
    {
        string restricted = directory.CreateFileDirectory("Videos", "Private");

        Assert.Equal(
            StatusCodes.Status404NotFound,
            await StatusOfFailedUploadAsync(friend, "Videos/Private", "a.bin"));
        Assert.Empty(Directory.EnumerateFileSystemEntries(restricted));
    }
    #endregion

    #region SaveFileDirectoryRowAsync
    // The last two have a row already, and are saved with other roles
    [Theory]
    [InlineData("Music")]
    [InlineData("Videos/2024")]
    [InlineData("Videos")]
    [InlineData("Videos/Private")]
    public async Task SaveFileDirectoryRowAsync_AllowedCategoryOrFileDirectoryInASharedOne_SavesIt(string fileDirectoryPath)
    {
        _ = directory.CreateFileDirectory(fileDirectoryPath.Split('/'));

        await service.SaveFileDirectoryRowAsync(admin, fileDirectoryPath, ["Family"]);

        await fileDirectoryService.Received(1).SaveFileDirectoryRowAsync(fileDirectoryPath, Arg.Is<List<string>>(roles => roles.Single() == "Family"));
    }

    // "Music" is allowed, but has no row
    [Theory]
    [InlineData("Secret", NotAllowed)]
    [InlineData("Music/2024", NotAllowed)]
    [InlineData("Videos/2024.", "the path leads to a file directory, but not by its own name")]
    [InlineData("Videos/Missing", "no file directory has this path")]
    public async Task SaveFileDirectoryRowAsync_AnythingElse_Throws404(string fileDirectoryPath, string expectedLogReason)
    {
        _ = directory.CreateFileDirectory("Secret");
        _ = directory.CreateFileDirectory("Music", "2024");
        _ = directory.CreateFileDirectory("Videos", "2024");

        NoAccess.AssertRefusal(await Assert.ThrowsAsync<ApiException>(() => service.SaveFileDirectoryRowAsync(admin, fileDirectoryPath, [])), expectedLogReason);

        await fileDirectoryService.DidNotReceiveWithAnyArgs().SaveFileDirectoryRowAsync(default!, default!);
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

    private async Task<bool> UploadAsync(LoggedInAccount account, string fileDirectory, string fileName, long offset, long totalSize, byte[] chunk)
    {
        await using MemoryStream content = new(chunk);
        return await service.SaveUploadChunkAsync(account, fileDirectory, fileName, offset, totalSize, content, TestContext.Current.CancellationToken);
    }

    private async Task<int> StatusOfFailedUploadAsync(LoggedInAccount account, string fileDirectory, string fileName)
    {
        ApiException exception = await Assert.ThrowsAsync<ApiException>(() => UploadAsync(account, fileDirectory, fileName, 0, 3, [1, 2, 3]));
        return exception.StatusCode;
    }
}
