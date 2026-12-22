using Backend.Communication.Internal;
using Backend.Communication.Outgoing;
using Backend.Tools;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Constants;
using DatabaseORM.Interface.Service;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Net.Http.Headers;

namespace Backend.ApiServices;

public class FileStorageService(
    ILogger<FileStorageService> logger,
    IConfiguration configuration,
    IFileDirectoryService fileDirectoryService,
    ThumbnailService thumbnailService)
{
    /// <summary>
    /// What the account can access inside a file directory. Without a path, the categories
    /// </summary>
    public async Task<List<FileDirectoryData>> GetFileDirectories(LoggedInAccount loggedInAccount, FileStorageTargetPathDetails? targetPathDetails = null)
    {
        List<FileDirectoryResource> rows = await fileDirectoryService.GetFileDirectoriesAsync();
        DirectoryInfo fileDirectory = new(GetFullPath(loggedInAccount, rows, targetPathDetails));
        IEnumerable<DirectoryInfo> accessibleFileDirectories =
            FileAccessTools.GetAccessibleFileDirectories(loggedInAccount, rows, targetPathDetails?.FileDirectoryPath, FileTools.GetFileDirectories(fileDirectory));

        List<FileDirectoryData> fileDirectories = [];
        foreach (DirectoryInfo childFileDirectory in accessibleFileDirectories)
        {
            string fileDirectoryPath = FileTools.JoinFileDirectoryPath(targetPathDetails?.FileDirectoryPath, childFileDirectory.Name);
            fileDirectories.Add(new FileDirectoryData
            {
                Name = childFileDirectory.Name,
                CreatedAtUtc = childFileDirectory.CreationTimeUtc,
                Path = fileDirectoryPath,
                Roles = FileAccessTools.GetRoles(rows, fileDirectoryPath),
                ItemCount = CountItems(loggedInAccount, rows, childFileDirectory, fileDirectoryPath)
            });
        }

        return fileDirectories;
    }

    public async Task<List<FileData>> GetFiles(LoggedInAccount loggedInAccount, FileStorageTargetPathDetails targetPathDetails)
    {
        List<FileDirectoryResource> rows = await fileDirectoryService.GetFileDirectoriesAsync();
        DirectoryInfo fileDirectory = new(GetFullPath(loggedInAccount, rows, targetPathDetails));

        return FileTools.GetFiles(fileDirectory)
            .Where(FileAccessTools.IsVisible)
            .Select(fileInfo => CreateFileData(fileInfo, targetPathDetails.FileDirectoryPath))
            .ToList();
    }

    /// <exception cref="ApiException">404, as for a file directory the account can't access, if no visible file in it has the hash</exception>
    public async Task<string> GetFileRoute(LoggedInAccount loggedInAccount, FileStorageTargetPathDetails targetPathDetails)
    {
        List<FileDirectoryResource> rows = await fileDirectoryService.GetFileDirectoriesAsync();
        DirectoryInfo fileDirectory = new(GetFullPath(loggedInAccount, rows, targetPathDetails));

        FileInfo file = FileTools.GetFiles(fileDirectory)
            .FirstOrDefault(fileInfo => targetPathDetails.FileClientHash?.Equals(EncryptionTools.GetMD5HashHexString(fileInfo.FullName), StringComparison.OrdinalIgnoreCase) == true)
            ?? throw FileAccessTools.NoAccessException("no file in the file directory has this hash");

        // Files hidden from the listing must not be downloadable either
        return FileAccessTools.IsVisible(file)
            ? file.FullName
            : throw FileAccessTools.NoAccessException("the file is hidden or a system one");
    }

    /// <summary>
    /// A video's or a picture's thumbnail, made first if it isn't made yet
    /// </summary>
    /// <exception cref="ApiException">404 as GetFileRoute's, or if the file has no thumbnail</exception>
    public async Task<string> GetThumbnailPath(LoggedInAccount loggedInAccount, FileStorageTargetPathDetails targetPathDetails, CancellationToken cancellationToken)
    {
        string filePath = await GetFileRoute(loggedInAccount, targetPathDetails);
        return await thumbnailService.GetThumbnailAsync(new FileInfo(filePath), cancellationToken)
            ?? throw new ApiException(StatusCodes.Status404NotFound, "This file has no thumbnail.");
    }

    /// <summary>
    /// Saves one chunk of an uploaded file, sent after the "fileName" form field
    /// </summary>
    /// <returns>True when the chunk completed the file</returns>
    public async Task<bool> SaveViaMultipartReaderAsync(
        LoggedInAccount loggedInAccount,
        FileStorageTargetPathDetails targetPathDetails,
        long offset,
        long totalSize,
        string boundary,
        Stream contentStream,
        CancellationToken cancellationToken)
    {
        List<FileDirectoryResource> rows = await fileDirectoryService.GetFileDirectoriesAsync();
        string fullTargetFileDirectoryPath = GetFullPath(loggedInAccount, rows, targetPathDetails);

        MultipartReader reader = new(boundary, contentStream);
        MultipartSection? section;

        // Process each section in the multipart body
        string? fileName = null;
        bool? isComplete = null;
        while ((section = await reader.ReadNextSectionAsync(cancellationToken)) != null)
        {
            // Check if the section is a file
            ContentDispositionHeaderValue? contentDisposition = section.GetContentDispositionHeader();
            if (contentDisposition != null && contentDisposition.IsFileDisposition())
            {
                // The offset belongs to one chunk of one file
                if (isComplete is not null)
                {
                    throw new ApiException(StatusCodes.Status400BadRequest, "Send one file per request.");
                }

                isComplete = await HandleFileReadAsync(loggedInAccount.AccountId, fullTargetFileDirectoryPath, offset, totalSize, section, fileName, cancellationToken);
            }
            else if (contentDisposition != null && contentDisposition.IsFormDisposition())
            {
                // Handle metadata (form fields)
                fileName = await HandleMetadataAsync(section, fileName, contentDisposition, cancellationToken);
            }
        }

        return isComplete ?? throw new ApiException(StatusCodes.Status400BadRequest, "The request contains no file.");
    }

    // The base file directory's without a path
    private string GetFullPath(LoggedInAccount loggedInAccount, List<FileDirectoryResource> rows, FileStorageTargetPathDetails? targetPathDetails)
    {
        string fullBaseFileDirectoryPath = GetFullBaseFileDirectoryPath();
        return targetPathDetails is null
            ? fullBaseFileDirectoryPath
            : FileAccessTools.GetFullPathIfAccessible(loggedInAccount, rows, fullBaseFileDirectoryPath, targetPathDetails);
    }

    private string GetFullBaseFileDirectoryPath()
    {
        return FileTools.GetFullBaseFileDirectoryPath(configuration.GetValue<string>(ConfigurationKeys.BaseFileDirectoryKey));
    }

    // A video's or a picture's facts are known once its thumbnail was asked for
    private FileData CreateFileData(FileInfo fileInfo, string fileDirectoryPath)
    {
        MediaFacts? facts = thumbnailService.GetFacts(fileInfo);
        return new FileData
        {
            Name = fileInfo.Name,
            Extension = fileInfo.Extension,
            SizeInBytes = fileInfo.Length,
            CreatedAtUtc = fileInfo.CreationTimeUtc,
            Identifier = EncryptionTools.GetMD5HashHexString(fileInfo.FullName),
            FileDirectoryPath = fileDirectoryPath,
            LengthInSeconds = MediaTools.IsVideo(fileInfo.Extension) ? facts?.LengthInSeconds : null,
            Width = facts?.Width,
            Height = facts?.Height,
            HasThumbnail = facts?.HasThumbnail ?? thumbnailService.CanMakeThumbnail(fileInfo)
        };
    }

    // The files and file directories directly inside one that the account can see
    private static int CountItems(LoggedInAccount loggedInAccount, List<FileDirectoryResource> rows, DirectoryInfo fileDirectory, string fileDirectoryPath)
    {
        return FileTools.GetFiles(fileDirectory).Count(FileAccessTools.IsVisible)
            + FileAccessTools.GetAccessibleFileDirectories(loggedInAccount, rows, fileDirectoryPath, FileTools.GetFileDirectories(fileDirectory)).Count();
    }

    private async Task<bool> HandleFileReadAsync(
        int accountId,
        string fullPath,
        long offset,
        long totalSize,
        MultipartSection section,
        string? fileName,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrEmpty(fileName))
        {
            throw new ApiException(StatusCodes.Status400BadRequest, "File name must be earlier in the form data than the file content!");
        }

        // The file name comes from the client, so it must not be able to point outside the target file directory
        string filePath = FileTools.GetFilePathInFileDirectory(fullPath, fileName);

        logger.LogInformation($"Receiving '{fileName}' from byte {offset} of {totalSize}.");
        string partialFilePath = FileUploadTools.GetPartialFilePath(GetFullBaseFileDirectoryPath(), filePath, accountId);
        bool isComplete = await FileUploadTools.WriteUploadChunkAsync(filePath, partialFilePath, offset, totalSize, section.Body, cancellationToken);
        if (isComplete)
        {
            logger.LogInformation($"Upload of '{fileName}' completed, {totalSize} bytes.");
        }

        return isComplete;
    }

    private async Task<string?> HandleMetadataAsync(
        MultipartSection section,
        string? fileName,
        ContentDispositionHeaderValue contentDisposition,
        CancellationToken cancellationToken)
    {
        string key = contentDisposition.Name.Value!;
        using StreamReader streamReader = new(section.Body);
        string value = await streamReader.ReadToEndAsync(cancellationToken);
        logger.LogInformation($"Received metadata: {key}-{value}");

        // Only the file name is used; any other field is logged and ignored
        return key == "fileName" ? value : fileName;
    }
}
