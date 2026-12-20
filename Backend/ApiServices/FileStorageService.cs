using Backend.Communication.Internal;
using Backend.Communication.Outgoing;
using Backend.Tools;
using DatabaseORM.Communication.Internal;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Constants;
using DatabaseORM.Interface.Service;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Net.Http.Headers;

namespace Backend.ApiServices;

public class FileStorageService(
    ILogger<FileStorageService> logger,
    IConfiguration configuration,
    IFileDirectoryService fileDirectoryService)
{
    /// <summary>
    /// What is open to the account inside a file directory. Without a path, the categories
    /// </summary>
    public async Task<List<FileDirectoryData>> GetFileDirectories(LoggedInAccount loggedInAccount, FileStorageTargetPathDetails? targetPathDetails = null)
    {
        FileDirectoryAccess access = await fileDirectoryService.GetAccessAsync(loggedInAccount);
        DirectoryInfo fileDirectory = new(GetFullPath(access, targetPathDetails));

        List<FileDirectoryData> fileDirectories = [];
        foreach (DirectoryInfo childFileDirectory in FileTools.GetOpenFileDirectories(access, fileDirectory, targetPathDetails?.FileDirectoryPath))
        {
            string fileDirectoryPath = FileTools.JoinFileDirectoryPath(targetPathDetails?.FileDirectoryPath, childFileDirectory.Name);
            fileDirectories.Add(new FileDirectoryData
            {
                Name = childFileDirectory.Name,
                CreatedAtUtc = childFileDirectory.CreationTimeUtc,
                Path = fileDirectoryPath,
                Roles = access.GetRoles(fileDirectoryPath),
                ItemCount = FileTools.CountItems(access, childFileDirectory, fileDirectoryPath)
            });
        }

        return fileDirectories;
    }

    public async Task<List<FileData>> GetFiles(LoggedInAccount loggedInAccount, FileStorageTargetPathDetails targetPathDetails)
    {
        FileDirectoryAccess access = await fileDirectoryService.GetAccessAsync(loggedInAccount);
        DirectoryInfo fileDirectory = new(GetFullPath(access, targetPathDetails));

        return FileTools.GetVisibleFiles(fileDirectory)
            .Select(fileInfo => new FileData
            {
                Extension = fileInfo.Extension,
                Name = fileInfo.Name,
                SizeInMb = Math.Round(fileInfo.Length / (1024.0m * 1024.0m), 3),
                SizeInGb = Math.Round(fileInfo.Length / (1024.0m * 1024.0m * 1024.0m), 3),
                CreatedAtUtc = fileInfo.CreationTime.ToUniversalTime(),
                Identifier = EncryptionTools.GetMD5HashHexString(fileInfo.FullName),
                SubPath = targetPathDetails.FileDirectoryPath
            })
            .ToList();
    }

    public async Task<string?> GetFileRoute(LoggedInAccount loggedInAccount, FileStorageTargetPathDetails targetPathDetails)
    {
        FileDirectoryAccess access = await fileDirectoryService.GetAccessAsync(loggedInAccount);
        DirectoryInfo fileDirectory = new(GetFullPath(access, targetPathDetails));

        // Files hidden from the listing (and unfinished uploads) must not be downloadable either
        return FileTools.GetVisibleFiles(fileDirectory)
            .Select(fileInfo => fileInfo.FullName)
            .FirstOrDefault(fileRoute => targetPathDetails.FileClientHash?.Equals(EncryptionTools.GetMD5HashHexString(fileRoute), StringComparison.OrdinalIgnoreCase) == true);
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
        FileDirectoryAccess access = await fileDirectoryService.GetAccessAsync(loggedInAccount);
        string fullTargetFileDirectoryPath = GetFullPath(access, targetPathDetails);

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

                isComplete = await HandleFileReadAsync(fullTargetFileDirectoryPath, offset, totalSize, section, fileName, cancellationToken);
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
    private string GetFullPath(FileDirectoryAccess access, FileStorageTargetPathDetails? targetPathDetails)
    {
        string? baseFileDirectory = configuration.GetValue<string>(ConfigurationKeys.BaseFileDirectoryKey);
        return targetPathDetails is null
            ? FileTools.GetFullBaseFileDirectoryPath(baseFileDirectory)
            : FileTools.GetFullPathIfValid(access.CanOpen(targetPathDetails.FileDirectoryPath), baseFileDirectory, targetPathDetails);
    }

    private async Task<bool> HandleFileReadAsync(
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
        bool isComplete = await FileUploadTools.WriteUploadChunkAsync(filePath, offset, totalSize, section.Body, cancellationToken);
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
