using Backend.Communication.Internal;
using Backend.Constants;
using System.Security.AccessControl;

namespace Backend.Tools;

public static class FileUploadTools
{
    // Named by the account too, so nobody can continue, replace or measure another one's upload
    public static string GetPartialFilePath(string fullBaseFileDirectoryPath, string filePath, int accountId)
    {
        string name = $"{FileTools.GetPathHash(filePath)}.{accountId}";
        return Path.Combine(fullBaseFileDirectoryPath, UploadConstants.PartialUploadDirectoryName, name);
    }

    public static void ThrowIfTooLarge(string filePath, long totalSize, int maxSizeInGB)
    {
        if (totalSize > maxSizeInGB * 1024L * 1024 * 1024)
        {
            throw new ApiException(StatusCodes.Status413PayloadTooLarge, $"'{Path.GetFileName(filePath)}' is too large: a file can have at most {maxSizeInGB} GB.");
        }
    }

    public static void ThrowIfDriveIsFull(string fullBaseFileDirectoryPath, int maxUsageInPercent)
    {
        DriveInfo drive = new(fullBaseFileDirectoryPath);
        double usageInPercent = 100.0 * (drive.TotalSize - drive.TotalFreeSpace) / drive.TotalSize;
        if (usageInPercent >= maxUsageInPercent)
        {
            throw new ApiException(StatusCodes.Status507InsufficientStorage, "There is no room for new files at the moment.", $"{usageInPercent:0}% of the drive is used");
        }
    }

    // True once the file is complete. A chunk replaces what had arrived from its offset on, as a broken one is sent again
    public static async Task<bool> WriteUploadChunkAsync(string filePath, string partialFilePath, long offset, long totalSize, Stream content, CancellationToken cancellationToken)
    {
        ValidateUploadChunk(filePath, offset, totalSize);
        ValidateNothingIsMissing(new FileInfo(partialFilePath), Path.GetFileName(filePath), offset);

        FileTools.CreateHiddenDirectory(Path.GetDirectoryName(partialFilePath)!);
        long writtenLength = await WriteToPartialFileAsync(partialFilePath, offset, content, cancellationToken);
        if (writtenLength < totalSize)
        {
            return false;
        }

        MoveFinishedUpload(partialFilePath, filePath);
        return true;
    }

    public static void DeleteAbandonedPartialUploads(ILogger logger, string fullBaseFileDirectoryPath, DateTime lastWriteBeforeUtc)
    {
        DirectoryInfo partialUploadDirectory = new(Path.Combine(fullBaseFileDirectoryPath, UploadConstants.PartialUploadDirectoryName));
        if (!partialUploadDirectory.Exists)
        {
            return;
        }

        foreach (FileInfo file in partialUploadDirectory.EnumerateFiles().Where(file => file.LastWriteTimeUtc < lastWriteBeforeUtc))
        {
            try
            {
                file.Delete();
                logger.LogInformation($"Deleted an abandoned partial upload: {file.FullName}");
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                logger.LogWarning(ex, $"Couldn't delete the abandoned partial upload {file.FullName}; the next upload tries again.");
            }
        }
    }

    private static void ValidateUploadChunk(string filePath, long offset, long totalSize)
    {
        string fileName = Path.GetFileName(filePath);
        if (offset < 0 || totalSize < 0 || offset > totalSize)
        {
            throw new ApiException(StatusCodes.Status400BadRequest, $"The upload of '{fileName}' has an invalid position or size.");
        }

        // A file directory, or a file the account can't see, has a name too
        if (Path.Exists(filePath))
        {
            throw CreateConflictException(fileName, "something has this name");
        }
    }

    private static void ValidateNothingIsMissing(FileInfo partialFile, string fileName, long offset)
    {
        long receivedBytes = partialFile.Exists ? partialFile.Length : 0;
        if (receivedBytes < offset)
        {
            throw CreateConflictException(fileName, $"the chunk starts at byte {offset}, but {receivedBytes} bytes of the upload have arrived");
        }
    }

    private static async Task<long> WriteToPartialFileAsync(string partialFilePath, long offset, Stream content, CancellationToken cancellationToken)
    {
        await using FileStream stream = new(partialFilePath, FileMode.OpenOrCreate, FileAccess.Write, FileShare.None, UploadConstants.WriteBufferSize, useAsync: true);
        stream.SetLength(offset);
        stream.Position = offset;
        await content.CopyToAsync(stream, cancellationToken);
        return stream.Length;
    }

    private static void MoveFinishedUpload(string partialFilePath, string filePath)
    {
        // So Windows warns before the file is run on the server
        File.WriteAllText(partialFilePath + UploadConstants.InternetMarkStream, UploadConstants.InternetMark);
        File.Move(partialFilePath, filePath);

        // Windows lets a moved file keep the permissions of its old folder, so it is told to inherit the new one's
        FileSecurity inherited = new();
        inherited.SetAccessRuleProtection(isProtected: false, preserveInheritance: false);
        new FileInfo(filePath).SetAccessControl(inherited);
    }

    // One answer for every clash, so it doesn't tell what has the name
    private static ApiException CreateConflictException(string fileName, string logReason)
    {
        return new ApiException(
            StatusCodes.Status409Conflict,
            $"'{fileName}' can't be saved here: its name may be taken, or its upload was interrupted. Try another name, or upload it again.",
            logReason);
    }
}
