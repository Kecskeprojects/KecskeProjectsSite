using Backend.Communication.Internal;
using Backend.Communication.Outgoing;
using Backend.Constants;
using Backend.Tools;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Constants;
using DatabaseORM.Interface.Service;

namespace Backend.ApiServices;

public class FileStorageService(
    ILogger<FileStorageService> logger,
    IConfiguration configuration,
    IFileDirectoryService fileDirectoryService,
    ThumbnailService thumbnailService,
    TimeProvider timeProvider)
{
    // Without a path, the categories
    public async Task<List<FileDirectoryData>> GetFileDirectories(LoggedInAccount loggedInAccount, string? fileDirectoryPath = null)
    {
        List<FileDirectoryResource> rows = await fileDirectoryService.GetFileDirectoryRowsAsync();
        DirectoryInfo fileDirectory = new(GetFullPath(loggedInAccount, rows, fileDirectoryPath));
        IEnumerable<DirectoryInfo> accessibleFileDirectories =
            FileAccessTools.GetAccessibleFileDirectories(loggedInAccount, rows, fileDirectoryPath, FileTools.EnumerateFileDirectories(fileDirectory));

        List<FileDirectoryData> fileDirectories = [];
        foreach (DirectoryInfo childFileDirectory in accessibleFileDirectories)
        {
            string childFileDirectoryPath = FileTools.JoinFileDirectoryPath(fileDirectoryPath, childFileDirectory.Name);
            fileDirectories.Add(new FileDirectoryData
            {
                Name = childFileDirectory.Name,
                CreatedAtUtc = childFileDirectory.CreationTimeUtc,
                Path = childFileDirectoryPath,
                Roles = FileAccessTools.GetRoles(rows, childFileDirectoryPath),
                ItemCount = CountItems(loggedInAccount, rows, childFileDirectory, childFileDirectoryPath)
            });
        }

        return fileDirectories;
    }

    public async Task<List<FileData>> GetFiles(LoggedInAccount loggedInAccount, string fileDirectoryPath)
    {
        List<FileDirectoryResource> rows = await fileDirectoryService.GetFileDirectoryRowsAsync();
        DirectoryInfo fileDirectory = new(GetFullPath(loggedInAccount, rows, fileDirectoryPath));

        return FileTools.EnumerateFiles(fileDirectory)
            .Where(FileAccessTools.IsVisible)
            .Select(fileInfo => CreateFileData(fileInfo, fileDirectoryPath))
            .ToList();
    }

    public async Task<FileInfo> GetFile(LoggedInAccount loggedInAccount, string fileDirectoryPath, string? fileName)
    {
        List<FileDirectoryResource> rows = await fileDirectoryService.GetFileDirectoryRowsAsync();
        FileInfo file = new(FileTools.GetFilePathInFileDirectory(GetFullPath(loggedInAccount, rows, fileDirectoryPath), fileName));

        // Files hidden from the listing must not be downloadable either
        return FileAccessTools.IsVisible(file)
            ? file
            : throw FileAccessTools.CreateNoAccessException(file.Exists ? "the file is hidden or a system one" : "no file in the file directory has this name");
    }

    public async Task<string> GetThumbnailPath(LoggedInAccount loggedInAccount, string fileDirectoryPath, string? fileName, CancellationToken cancellationToken)
    {
        FileInfo file = await GetFile(loggedInAccount, fileDirectoryPath, fileName);
        return await thumbnailService.GetThumbnailAsync(file, cancellationToken)
            ?? throw new ApiException(StatusCodes.Status404NotFound, "This file has no thumbnail.");
    }

    public async Task<bool> SaveUploadChunk(
        LoggedInAccount loggedInAccount,
        string fileDirectoryPath,
        string? fileName,
        long offset,
        long totalSize,
        Stream chunk,
        CancellationToken cancellationToken)
    {
        List<FileDirectoryResource> rows = await fileDirectoryService.GetFileDirectoryRowsAsync();
        string filePath = FileTools.GetFilePathInFileDirectory(GetFullPath(loggedInAccount, rows, fileDirectoryPath), fileName);
        string partialFilePath = FileUploadTools.GetPartialFilePath(GetFullBaseFileDirectoryPath(), filePath, loggedInAccount.AccountId);

        // An upload that starts clears away those nobody has continued
        if (offset == 0)
        {
            DateTime lastWriteBeforeUtc = (timeProvider.GetUtcNow() - UploadConstants.AbandonedPartialUploadAge).UtcDateTime;
            FileUploadTools.DeleteAbandonedPartialUploads(logger, GetFullBaseFileDirectoryPath(), lastWriteBeforeUtc);
        }

        logger.LogInformation($"Receiving '{fileName}' from byte {offset} of {totalSize}.");
        bool isComplete = await FileUploadTools.WriteUploadChunkAsync(filePath, partialFilePath, offset, totalSize, chunk, cancellationToken);
        if (isComplete)
        {
            logger.LogInformation($"Upload of '{fileName}' completed, {totalSize} bytes.");
        }

        return isComplete;
    }

    public async Task<List<FileDirectoryRowData>> GetFileDirectoryRows()
    {
        List<FileDirectoryResource> rows = await fileDirectoryService.GetFileDirectoryRowsAsync();
        string fullBaseFileDirectoryPath = GetFullBaseFileDirectoryPath();

        return rows
            .Select(row => new FileDirectoryRowData
            {
                Path = row.Path,
                Roles = row.Roles,
                IsMissing = FileTools.GetFullPath(fullBaseFileDirectoryPath, row.Path) is null
            })
            .ToList();
    }

    public async Task SaveFileDirectoryRow(LoggedInAccount loggedInAccount, string fileDirectoryPath, List<string> roleNames)
    {
        List<FileDirectoryResource> rows = await fileDirectoryService.GetFileDirectoryRowsAsync();
        string[] forbiddenCategories = configuration.GetSection(ConfigurationKeys.ForbiddenCategoriesKey).Get<string[]>() ?? [];
        FileAccessTools.ThrowIfNotShareable(loggedInAccount, rows, forbiddenCategories, GetFullBaseFileDirectoryPath(), fileDirectoryPath);

        await fileDirectoryService.SaveFileDirectoryRowAsync(fileDirectoryPath, roleNames);
    }

    public Task RemoveFileDirectoryRow(string fileDirectoryPath)
    {
        return fileDirectoryService.RemoveFileDirectoryRowAsync(fileDirectoryPath);
    }

    private string GetFullPath(LoggedInAccount loggedInAccount, List<FileDirectoryResource> rows, string? fileDirectoryPath)
    {
        string fullBaseFileDirectoryPath = GetFullBaseFileDirectoryPath();
        return fileDirectoryPath is null
            ? fullBaseFileDirectoryPath
            : FileAccessTools.GetFullPathIfAccessible(loggedInAccount, rows, fullBaseFileDirectoryPath, fileDirectoryPath);
    }

    private string GetFullBaseFileDirectoryPath()
    {
        return FileTools.GetFullBaseFileDirectoryPath(configuration.GetValue<string>(ConfigurationKeys.BaseFileDirectoryKey));
    }

    private FileData CreateFileData(FileInfo fileInfo, string fileDirectoryPath)
    {
        MediaFacts? facts = thumbnailService.GetFacts(fileInfo);
        return new FileData
        {
            Name = fileInfo.Name,
            Extension = fileInfo.Extension,
            SizeInBytes = fileInfo.Length,
            CreatedAtUtc = fileInfo.CreationTimeUtc,
            FileDirectoryPath = fileDirectoryPath,
            LengthInSeconds = facts?.LengthInSeconds,
            Width = facts?.Width,
            Height = facts?.Height,
            HasThumbnail = facts?.HasThumbnail ?? thumbnailService.CanMakeThumbnail(fileInfo)
        };
    }

    private static int CountItems(LoggedInAccount loggedInAccount, List<FileDirectoryResource> rows, DirectoryInfo fileDirectory, string fileDirectoryPath)
    {
        return FileTools.EnumerateFilesAndFileDirectories(fileDirectory).Count(item => FileAccessTools.IsVisible(item)
            && (item is FileInfo || FileAccessTools.CanAccess(loggedInAccount, rows, FileTools.JoinFileDirectoryPath(fileDirectoryPath, item.Name))));
    }
}
