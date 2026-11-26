using Backend.Communication.Internal;
using Backend.Communication.Outgoing;
using Backend.Tools;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Constants;
using DatabaseORM.Service;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Net.Http.Headers;

namespace Backend.ApiServices;

public class FileStorageService(
    ILogger<FileStorageService> logger,
    IConfiguration configuration,
    FileDirectoryService fileDirectoryService)
{
    public async Task<List<FileData>> GetFilesInDirectory(LoggedInAccount loggedInAccount, FileStorageTargetPathDetails targetPathDetails)
    {
        string fullTargetDirectoryPath = await GetFullPath(loggedInAccount, targetPathDetails);
        string? baseDirectory = configuration.GetValue<string>(ConfigurationKeys.BaseFileDirectoryKey);

        return new DirectoryInfo(fullTargetDirectoryPath)
            .EnumerateFiles()
            .Where(FileTools.IsVisible)
            .Select(fileInfo => new FileData
            {
                Extension = fileInfo.Extension,
                Name = fileInfo.Name,
                SizeInMb = Math.Round(fileInfo.Length / (1024.0m * 1024.0m), 3),
                SizeInGb = Math.Round(fileInfo.Length / (1024.0m * 1024.0m * 1024.0m), 3),
                CreatedAtUtc = fileInfo.CreationTime.ToUniversalTime(),
                Identifier = EncryptionTools.GetMD5HashHexString(fileInfo.FullName),
                SubPath = FileTools.GetClientSubPath(baseDirectory, targetPathDetails.RootDirectory, fileInfo.DirectoryName)
            })
            .ToList();
    }

    public async Task<List<DirectoryData>> GetDirectoriesInDirectory(LoggedInAccount loggedInAccount, FileStorageTargetPathDetails targetPathDetails)
    {
        string fullTargetDirectoryPath = await GetFullPath(loggedInAccount, targetPathDetails);
        string? baseDirectory = configuration.GetValue<string>(ConfigurationKeys.BaseFileDirectoryKey);

        return new DirectoryInfo(fullTargetDirectoryPath)
            .EnumerateDirectories()
            .Where(FileTools.IsVisible)
            .Select(directoryInfo => new DirectoryData
            {
                Name = directoryInfo.Name,
                CreatedAtUtc = directoryInfo.CreationTime.ToUniversalTime(),
                SubPath = FileTools.GetClientSubPath(baseDirectory, targetPathDetails.RootDirectory, directoryInfo.FullName)
            })
            .ToList();
    }

    public async Task<string?> GetFileRoute(LoggedInAccount loggedInAccount, FileStorageTargetPathDetails targetPathDetails)
    {
        string fullTargetDirectoryPath = await GetFullPath(loggedInAccount, targetPathDetails);

        // Files hidden from the listing (and unfinished uploads) must not be downloadable either
        return new DirectoryInfo(fullTargetDirectoryPath)
            .EnumerateFiles()
            .Where(FileTools.IsVisible)
            .Select(fileInfo => fileInfo.FullName)
            .FirstOrDefault(fileRoute => targetPathDetails.FileClientHash?.Equals(EncryptionTools.GetMD5HashHexString(fileRoute), StringComparison.OrdinalIgnoreCase) == true);
    }

    /// <summary>
    /// Saves one chunk of an uploaded file (see <see cref="FileUploadTools.WriteUploadChunkAsync"/>). The request holds one
    /// file part, after the "fileName" form field.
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
        string fullTargetDirectoryPath = await GetFullPath(loggedInAccount, targetPathDetails);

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

                isComplete = await HandleFileReadAsync(fullTargetDirectoryPath, offset, totalSize, section, fileName, cancellationToken);
            }
            else if (contentDisposition != null && contentDisposition.IsFormDisposition())
            {
                // Handle metadata (form fields)
                fileName = await HandleMetadataAsync(section, fileName, contentDisposition, cancellationToken);
            }
        }

        return isComplete ?? throw new ApiException(StatusCodes.Status400BadRequest, "The request contains no file.");
    }

    private async Task<string> GetFullPath(LoggedInAccount loggedInAccount, FileStorageTargetPathDetails targetPathDetails)
    {
        string? baseDirectory = configuration.GetValue<string>(ConfigurationKeys.BaseFileDirectoryKey);
        bool directoryAccessAllowed =
            await fileDirectoryService.AccountHasAccessToDirectoryAsync(loggedInAccount, targetPathDetails.RootDirectory);

        string fullPath = FileTools.GetFullPathIfValid(directoryAccessAllowed, baseDirectory, targetPathDetails);
        return fullPath;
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

        // The file name comes from the client, so it must not be able to point outside the target directory
        string filePath = FileTools.GetFilePathInDirectory(fullPath, fileName);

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
        switch (key)
        {
            case "fileName":
            {
                fileName = value;
                break;
            }
            default:
                break;
        }

        return fileName;
    }
}
