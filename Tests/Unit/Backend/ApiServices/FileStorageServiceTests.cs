using Backend.ApiServices;
using Backend.Communication.Internal;
using Backend.Communication.Outgoing;
using Backend.Tools;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Constants;
using DatabaseORM.Interface.Repository;
using DatabaseORM.Model;
using DatabaseORM.Service;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using NSubstitute;
using Tests.Common.Tools;
using Tests.Mocks.Database;

namespace Tests.Unit.Backend.ApiServices;

// The base folder is a temp folder with two categories: "Videos" for the Admin role, and "Open" with no roles (open to
// every logged-in account). The upload tests send the multipart body a browser's FormData sends: the "fileName" field,
// then the file part, with quoted names
public sealed class FileStorageServiceTests : IDisposable
{
    private const string Boundary = "test-boundary";

    private static readonly LoggedInAccount admin = new() { AccountId = 1, UserName = "kecske", Roles = ["Admin"] };
    private static readonly LoggedInAccount guest = new() { AccountId = 2, UserName = "anna", Roles = [] };

    private readonly TemporaryDirectory directory = new();
    private readonly FileStorageService service;

    public FileStorageServiceTests()
    {
        _ = directory.CreateFolder("Videos");
        _ = directory.CreateFolder("Open");

        IGenericRepository<FileDirectory> repository = Substitute.For<IGenericRepository<FileDirectory>>();
        FileDirectory videos = new() { FileDirectoryId = 1, RelativePath = "Videos", DisplayName = "Videos" };
        videos.Roles.Add(new Role { Name = "Admin" });
        _ = repository.HasRows(videos, new FileDirectory { FileDirectoryId = 2, RelativePath = "Open", DisplayName = "Open" });

        IConfiguration configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { [ConfigurationKeys.BaseFileDirectoryKey] = directory.FullPath })
            .Build();

        service = new FileStorageService(NullLogger<FileStorageService>.Instance, configuration, new FileDirectoryService(repository));
    }

    public void Dispose()
    {
        directory.Dispose();
    }

    #region GetFilesInDirectory
    [Fact]
    public async Task GetFilesInDirectory_CategoryFolder_ListsItsVisibleFilesOnly()
    {
        string video = WriteFile(5, "Videos", "a.mp4");
        HideFile(WriteFile(1, "Videos", "hidden.mp4"), FileAttributes.Hidden);
        HideFile(WriteFile(1, "Videos", "desktop.ini"), FileAttributes.System);
        _ = directory.CreateFolder("Videos", "2024");

        List<FileData> files = await service.GetFilesInDirectory(admin, new FileStorageTargetPathDetails("Videos"));

        FileData file = Assert.Single(files);
        Assert.Equal("a.mp4", file.Name);
        Assert.Equal(".mp4", file.Extension);
        Assert.Equal(EncryptionTools.GetMD5HashHexString(video), file.Identifier);
        Assert.Equal("Videos", file.SubPath);
        Assert.Equal(DateTimeKind.Utc, file.CreatedAtUtc.Kind);
    }

    [Fact]
    public async Task GetFilesInDirectory_SubFolder_GivesTheSlashSeparatedSubPath()
    {
        _ = directory.CreateFolder("Videos", "2024", "Summer");
        _ = WriteFile(1, "Videos", "2024", "Summer", "a.mp4");

        List<FileData> files = await service.GetFilesInDirectory(admin, new FileStorageTargetPathDetails("Videos/2024/Summer"));

        Assert.Equal("Videos/2024/Summer", Assert.Single(files).SubPath);
    }

    [Fact]
    public async Task GetFilesInDirectory_LargeFile_GivesItsSizeInMbAndGb()
    {
        string path = directory.PathOf("Videos", "big.bin");
        using (FileStream stream = File.Create(path))
        {
            stream.SetLength(3 * 1024 * 1024 / 2); // 1.5 MB, sparse enough to be quick
        }

        FileData file = Assert.Single(await service.GetFilesInDirectory(admin, new FileStorageTargetPathDetails("Videos")));

        Assert.Equal(1.5m, file.SizeInMb);
        Assert.Equal(0.001m, file.SizeInGb);
    }

    [Fact]
    public async Task GetFilesInDirectory_NoRoleForTheCategory_Throws403()
    {
        ApiException exception = await Assert.ThrowsAsync<ApiException>(
            () => service.GetFilesInDirectory(guest, new FileStorageTargetPathDetails("Videos")));

        Assert.Equal(StatusCodes.Status403Forbidden, exception.StatusCode);
    }

    [Fact]
    public async Task GetFilesInDirectory_CategoryWithoutRoles_IsOpenToEveryAccount()
    {
        _ = WriteFile(1, "Open", "readme.txt");

        _ = Assert.Single(await service.GetFilesInDirectory(guest, new FileStorageTargetPathDetails("Open")));
    }
    #endregion

    #region GetDirectoriesInDirectory
    [Fact]
    public async Task GetDirectoriesInDirectory_CategoryFolder_ListsItsVisibleFoldersOnly()
    {
        _ = directory.CreateFolder("Videos", "2024");
        DirectoryInfo hidden = new(directory.CreateFolder("Videos", ".thumbnails"));
        hidden.Attributes |= FileAttributes.Hidden;

        List<DirectoryData> folders = await service.GetDirectoriesInDirectory(admin, new FileStorageTargetPathDetails("Videos"));

        DirectoryData folder = Assert.Single(folders);
        Assert.Equal("2024", folder.Name);
        Assert.Equal("Videos/2024", folder.SubPath);
    }
    #endregion

    #region GetFileRoute
    [Fact]
    public async Task GetFileRoute_HashOfAFile_ReturnsItsFullPath()
    {
        string video = WriteFile(5, "Videos", "a.mp4");

        string? route = await service.GetFileRoute(admin, DownloadPath("Videos", EncryptionTools.GetMD5HashHexString(video)));

        Assert.Equal(video, route);
    }

    [Fact]
    public async Task GetFileRoute_HashInUpperCase_StillFindsTheFile()
    {
        string video = WriteFile(5, "Videos", "a.mp4");

        string? route = await service.GetFileRoute(admin, DownloadPath("Videos", EncryptionTools.GetMD5HashHexString(video).ToUpperInvariant()));

        Assert.Equal(video, route);
    }

    // The listing skips hidden files, so knowing a hidden file's hash must not be enough to download it
    [Fact]
    public async Task GetFileRoute_HiddenFile_ReturnsNull()
    {
        string hiddenFile = WriteFile(5, "Videos", "secret.mp4");
        HideFile(hiddenFile, FileAttributes.Hidden);

        Assert.Null(await service.GetFileRoute(admin, DownloadPath("Videos", EncryptionTools.GetMD5HashHexString(hiddenFile))));
    }

    [Fact]
    public async Task GetFileRoute_UnknownHash_ReturnsNull()
    {
        _ = WriteFile(5, "Videos", "a.mp4");

        Assert.Null(await service.GetFileRoute(admin, DownloadPath("Videos", "0123456789abcdef0123456789abcdef")));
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

    // The file name comes from the client, so it must not point outside the folder
    [Fact]
    public async Task SaveViaMultipartReaderAsync_FileNameWithAPath_Throws400AndWritesNothingOutside()
    {
        Assert.Equal(
            StatusCodes.Status400BadRequest,
            await StatusOfFailedUploadAsync(admin, "Videos", FileNameField(@"..\Open\a.bin"), FilePart([1, 2, 3])));
        Assert.Empty(Directory.EnumerateFileSystemEntries(directory.PathOf("Open")));
    }

    [Fact]
    public async Task SaveViaMultipartReaderAsync_NoRoleForTheCategory_Throws403AndWritesNothing()
    {
        Assert.Equal(
            StatusCodes.Status403Forbidden,
            await StatusOfFailedUploadAsync(guest, "Videos", FileNameField("a.bin"), FilePart([1, 2, 3])));
        Assert.Empty(Directory.EnumerateFileSystemEntries(directory.PathOf("Videos")));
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

    private static FileStorageTargetPathDetails DownloadPath(string folder, string hash)
    {
        return new FileStorageTargetPathDetails($"{folder}/{hash}", isFile: true);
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

    private async Task<bool> UploadAsync(LoggedInAccount account, string folder, long offset, long totalSize, params string[] parts)
    {
        string body = string.Concat(parts.Select(part => $"--{Boundary}\r\n{part}\r\n")) + $"--{Boundary}--\r\n";
        await using MemoryStream content = new(System.Text.Encoding.Latin1.GetBytes(body));

        return await service.SaveViaMultipartReaderAsync(
            account,
            new FileStorageTargetPathDetails(folder),
            offset,
            totalSize,
            Boundary,
            content,
            TestContext.Current.CancellationToken);
    }

    private async Task<int> StatusOfFailedUploadAsync(LoggedInAccount account, string folder, params string[] parts)
    {
        ApiException exception = await Assert.ThrowsAsync<ApiException>(() => UploadAsync(account, folder, 0, 3, parts));
        return exception.StatusCode;
    }
}
