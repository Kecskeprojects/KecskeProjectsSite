using Backend.Communication.Internal;
using Backend.Constants;

namespace Backend.Tools;

public static class FileUploadTools
{
    /// <summary>
    /// Appends a chunk to the account's hidden partial file of the upload, renamed once complete; a chunk at offset 0 starts over
    /// </summary>
    /// <returns>True when the file is complete</returns>
    /// <exception cref="ApiException">400 for an invalid offset or size, 409 if the name is taken or the chunk doesn't continue the upload</exception>
    public static async Task<bool> WriteUploadChunkAsync(string filePath, int accountId, long offset, long totalSize, Stream content, CancellationToken cancellationToken)
    {
        string fileName = Path.GetFileName(filePath);
        ValidateUploadChunk(filePath, offset, totalSize);

        // Each account has its own, so nobody can continue, replace or measure another account's upload
        FileInfo partialFile = new($"{filePath}.{accountId}{UploadConstants.PartialUploadSuffix}");
        FileMode mode = PreparePartialFile(partialFile, fileName, offset);
        long writtenLength = await WriteToPartialFileAsync(partialFile.FullName, mode, content, cancellationToken);

        if (writtenLength > totalSize)
        {
            partialFile.Delete();
            throw new ApiException(StatusCodes.Status400BadRequest, $"The upload of '{fileName}' is larger than its stated size of {totalSize} bytes.");
        }

        if (writtenLength < totalSize)
        {
            return false;
        }

        RenameFinishedUpload(partialFile.FullName, filePath);
        return true;
    }

    /// <summary>
    /// Deletes the hidden partial files under the file directory last written before the given time; returns how many
    /// </summary>
    public static int DeleteAbandonedPartialUploads(ILogger logger, string fileDirectory, DateTime lastWriteBeforeUtc)
    {
        // Partial files are hidden, so only system files are skipped; simple matching ignores 8.3 short names
        EnumerationOptions options = new()
        {
            RecurseSubdirectories = true,
            IgnoreInaccessible = true,
            AttributesToSkip = FileAttributes.System,
            MatchType = MatchType.Simple,
        };

        int deleted = 0;
        IEnumerable<FileInfo> partialFiles = new DirectoryInfo(fileDirectory).EnumerateFiles("*" + UploadConstants.PartialUploadSuffix, options);
        foreach (FileInfo file in partialFiles)
        {
            if (!file.Attributes.HasFlag(FileAttributes.Hidden) || file.LastWriteTimeUtc >= lastWriteBeforeUtc)
            {
                continue;
            }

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
    /// Checks that the chunk continues the partial file, or deletes a leftover one at offset 0; returns the open mode
    /// </summary>
    /// <exception cref="ApiException">409 if a visible file is in the way or the chunk doesn't continue the file</exception>
    private static FileMode PreparePartialFile(FileInfo partialFile, string fileName, long offset)
    {
        if (partialFile.Exists && !partialFile.Attributes.HasFlag(FileAttributes.Hidden))
        {
            // A visible file of that name wasn't made by an upload, so it must not be replaced or appended to
            throw ConflictException(fileName, $"a visible file has the name of the account's partial file, '{partialFile.Name}'");
        }

        if (offset == 0)
        {
            // A FileStream can't overwrite a hidden file, so a leftover partial file is deleted first
            partialFile.Delete();
            return FileMode.CreateNew;
        }

        if (!partialFile.Exists || partialFile.Length != offset)
        {
            long receivedBytes = partialFile.Exists ? partialFile.Length : 0;
            throw ConflictException(fileName, $"the chunk starts at byte {offset}, but {receivedBytes} bytes of the upload have arrived");
        }

        return FileMode.Append;
    }

    /// <summary>
    /// Appends the content to the partial file, hidden while still open, and returns its new length
    /// </summary>
    private static async Task<long> WriteToPartialFileAsync(string partialFilePath, FileMode mode, Stream content, CancellationToken cancellationToken)
    {
        await using FileStream stream = new(partialFilePath, mode, FileAccess.Write, FileShare.None, bufferSize: 16 * 1024 * 1024, useAsync: true);
        if (mode == FileMode.CreateNew)
        {
            File.SetAttributes(partialFilePath, FileAttributes.Hidden);
        }

        await content.CopyToAsync(stream, cancellationToken);
        return stream.Length;
    }

    /// <summary>
    /// Gives a complete upload its real name and makes it visible
    /// </summary>
    /// <exception cref="ApiException">409 if something got the name during the upload, such as another upload</exception>
    private static void RenameFinishedUpload(string partialFilePath, string filePath)
    {
        try
        {
            File.Move(partialFilePath, filePath);
        }
        catch (IOException) when (Path.Exists(filePath))
        {
            throw ConflictException(Path.GetFileName(filePath), $"{DescribeWhatHasTheName(filePath)} got this name during the upload");
        }

        // The rename keeps the attributes, so the finished file is still hidden until here
        FileAttributes attributes = File.GetAttributes(filePath);
        File.SetAttributes(filePath, attributes.WithoutFlag(FileAttributes.Hidden));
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

    /// <summary>
    /// The attributes without the flag; the counterpart of <see cref="Enum.HasFlag"/>
    /// </summary>
    private static FileAttributes WithoutFlag(this FileAttributes attributes, FileAttributes flag)
    {
        return attributes & ~flag;
    }
}
