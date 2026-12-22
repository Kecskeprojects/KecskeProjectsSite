using Backend.Communication.Internal;
using Backend.Constants;
using System.Security.AccessControl;

namespace Backend.Tools;

public static class FileUploadTools
{
    /// <summary>
    /// Where an account's unfinished upload of a file is kept: in the one hidden folder for all of them, so the cleanup looks
    /// nowhere else. Named by the file's path, and by the account, so nobody can continue, replace or measure another one's
    /// </summary>
    public static string GetPartialFilePath(string fullBaseFileDirectoryPath, string filePath, int accountId)
    {
        string name = $"{EncryptionTools.GetMD5HashHexString(filePath)}.{accountId}{UploadConstants.PartialUploadSuffix}";
        return Path.Combine(fullBaseFileDirectoryPath, UploadConstants.PartialUploadDirectoryName, name);
    }

    /// <summary>
    /// Appends a chunk to the partial file of the upload, moved to its own path once complete; a chunk at offset 0 starts over
    /// </summary>
    /// <returns>True when the file is complete</returns>
    /// <exception cref="ApiException">400 for an invalid offset or size, 409 if the name is taken or the chunk doesn't continue the upload</exception>
    public static async Task<bool> WriteUploadChunkAsync(string filePath, string partialFilePath, long offset, long totalSize, Stream content, CancellationToken cancellationToken)
    {
        string fileName = Path.GetFileName(filePath);
        ValidateUploadChunk(filePath, offset, totalSize);

        FileMode mode = GetPartialFileMode(new FileInfo(partialFilePath), fileName, offset);
        FileTools.CreateHiddenDirectory(Path.GetDirectoryName(partialFilePath)!);
        long writtenLength = await WriteToPartialFileAsync(partialFilePath, mode, content, cancellationToken);

        if (writtenLength > totalSize)
        {
            File.Delete(partialFilePath);
            throw new ApiException(StatusCodes.Status400BadRequest, $"The upload of '{fileName}' is larger than its stated size of {totalSize} bytes.");
        }

        if (writtenLength < totalSize)
        {
            return false;
        }

        MoveFinishedUpload(partialFilePath, filePath);
        return true;
    }

    /// <summary>
    /// Deletes the partial files last written before the given time; returns how many
    /// </summary>
    public static int DeleteAbandonedPartialUploads(ILogger logger, string fullBaseFileDirectoryPath, DateTime lastWriteBeforeUtc)
    {
        DirectoryInfo partialUploadDirectory = new(Path.Combine(fullBaseFileDirectoryPath, UploadConstants.PartialUploadDirectoryName));
        if (!partialUploadDirectory.Exists)
        {
            return 0;
        }

        int deleted = 0;
        foreach (FileInfo file in partialUploadDirectory.EnumerateFiles().Where(file => file.LastWriteTimeUtc < lastWriteBeforeUtc))
        {
            try
            {
                file.Delete();
                deleted++;
                logger.LogInformation("Deleted an abandoned partial upload, last written {LastWriteUtc:u}: {Path}", file.LastWriteTimeUtc, file.FullName);
            }
            catch (Exception exception) when (exception is IOException or UnauthorizedAccessException)
            {
                logger.LogWarning(exception, "Couldn't delete the abandoned partial upload {Path}; the next run tries again.", file.FullName);
            }
        }

        return deleted;
    }

    /// <exception cref="ApiException">400 for an invalid offset or size, 409 if anything has the name</exception>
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
            throw ConflictException(fileName, $"{DescribeWhatHasTheName(filePath)} has this name");
        }
    }

    /// <summary>
    /// Checks that the chunk continues the partial file; one at offset 0 replaces what a failed upload left
    /// </summary>
    /// <exception cref="ApiException">409 if the chunk doesn't continue the file</exception>
    private static FileMode GetPartialFileMode(FileInfo partialFile, string fileName, long offset)
    {
        if (offset == 0)
        {
            return FileMode.Create;
        }

        long receivedBytes = partialFile.Exists ? partialFile.Length : 0;
        return receivedBytes == offset
            ? FileMode.Append
            : throw ConflictException(fileName, $"the chunk starts at byte {offset}, but {receivedBytes} bytes of the upload have arrived");
    }

    /// <summary>
    /// Writes the content to the partial file and returns its new length
    /// </summary>
    private static async Task<long> WriteToPartialFileAsync(string partialFilePath, FileMode mode, Stream content, CancellationToken cancellationToken)
    {
        await using FileStream stream = new(partialFilePath, mode, FileAccess.Write, FileShare.None, bufferSize: 16 * 1024 * 1024, useAsync: true);
        await content.CopyToAsync(stream, cancellationToken);
        return stream.Length;
    }

    /// <summary>
    /// Moves a complete upload to its own path. On the same drive that only renames it
    /// </summary>
    /// <exception cref="ApiException">409 if something got the name during the upload, such as another upload</exception>
    private static void MoveFinishedUpload(string partialFilePath, string filePath)
    {
        try
        {
            File.Move(partialFilePath, filePath);
        }
        catch (IOException) when (Path.Exists(filePath))
        {
            throw ConflictException(Path.GetFileName(filePath), $"{DescribeWhatHasTheName(filePath)} got this name during the upload");
        }

        // Windows lets a moved file keep the permissions of the folder it was made in, so it is told to inherit the new one's
        FileSecurity inherited = new();
        inherited.SetAccessRuleProtection(isProtected: false, preserveInheritance: false);
        new FileInfo(filePath).SetAccessControl(inherited);
    }

    // One answer for every clash, so it doesn't tell what has the name; the log gets the reason
    private static ApiException ConflictException(string fileName, string logReason)
    {
        return new ApiException(
            StatusCodes.Status409Conflict,
            $"'{fileName}' can't be saved here: its name may be taken, or its upload was interrupted. Try another name, or upload it again.",
            logReason);
    }

    // What has the upload's name, for the log
    private static string DescribeWhatHasTheName(string filePath)
    {
        if (Directory.Exists(filePath))
        {
            return "a file directory";
        }

        return FileAccessTools.IsVisible(new FileInfo(filePath)) ? "a file" : "a hidden or system file";
    }
}
