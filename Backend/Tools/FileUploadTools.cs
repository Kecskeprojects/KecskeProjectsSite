using Backend.Communication.Internal;
using Backend.Constants;

namespace Backend.Tools;

public static class FileUploadTools
{
    // An upload is written to a hidden "<name>.partial" file next to its target, which the listing and downloads skip like
    // every hidden file (FileTools.IsVisible), and gets its real name once all of it has arrived

    /// <summary>
    /// Writes one chunk of an upload: the bytes of <paramref name="content"/>, which start at <paramref name="offset"/> in a
    /// file of <paramref name="totalSize"/> bytes. The chunks go into a hidden partial file, which gets the real name once all
    /// bytes have arrived. A chunk at offset 0 starts the upload over and replaces a partial file left by a failed upload.
    /// Any other chunk must start exactly where the partial file ends, so no chunk is appended twice or out of order.
    /// Returns true when the file is complete.
    /// </summary>
    /// <exception cref="ApiException">400 for an invalid offset or size, 409 if the file already exists or the chunk doesn't
    /// continue the partial file</exception>
    public static async Task<bool> WriteUploadChunkAsync(string filePath, long offset, long totalSize, Stream content, CancellationToken cancellationToken)
    {
        string fileName = Path.GetFileName(filePath);
        ValidateUploadChunk(filePath, offset, totalSize);

        FileInfo partialFile = new(filePath + UploadConstants.PartialUploadSuffix);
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
    /// Deletes the partial files of uploads nobody has written to since <paramref name="lastWriteBeforeUtc"/>, anywhere under
    /// <paramref name="baseDirectory"/>. Only a hidden file with the partial suffix counts, as an upload makes it: a visible
    /// file of that name was put there some other way. A file that can't be deleted (still open, no rights) is logged and
    /// left for the next run. Returns how many were deleted.
    /// </summary>
    public static int DeleteAbandonedPartialUploads(ILogger logger, string baseDirectory, DateTime lastWriteBeforeUtc)
    {
        // The default options skip hidden files and folders, which is what a partial file is; system folders (the recycle
        // bin) stay skipped. Simple matching, because Windows' own also matches a "*.partial" pattern against short 8.3 names
        EnumerationOptions options = new()
        {
            RecurseSubdirectories = true,
            IgnoreInaccessible = true,
            AttributesToSkip = FileAttributes.System,
            MatchType = MatchType.Simple,
        };

        int deleted = 0;
        IEnumerable<FileInfo> partialFiles = new DirectoryInfo(baseDirectory).EnumerateFiles("*" + UploadConstants.PartialUploadSuffix, options);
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

    /// <exception cref="ApiException">400 for an invalid offset or size, 409 if the file already exists</exception>
    private static void ValidateUploadChunk(string filePath, long offset, long totalSize)
    {
        string fileName = Path.GetFileName(filePath);
        if (offset < 0 || totalSize < 0 || offset > totalSize)
        {
            throw new ApiException(StatusCodes.Status400BadRequest, $"The upload of '{fileName}' has an invalid position or size.");
        }

        if (File.Exists(filePath))
        {
            throw new ApiException(StatusCodes.Status409Conflict, $"File '{fileName}' already exists in this directory.");
        }
    }

    /// <summary>
    /// Checks that a chunk continues the partial file where it ends, or, for a chunk at offset 0, deletes a partial file left by
    /// a failed upload. Returns the mode to open the partial file in.
    /// </summary>
    /// <exception cref="ApiException">409 if a visible file has the partial file's name, or the chunk doesn't start where the
    /// partial file ends</exception>
    private static FileMode PreparePartialFile(FileInfo partialFile, string fileName, long offset)
    {
        if (partialFile.Exists && !partialFile.Attributes.HasFlag(FileAttributes.Hidden))
        {
            // A visible file of that name wasn't made by an upload, so it must not be replaced or appended to
            throw new ApiException(StatusCodes.Status409Conflict, $"File '{partialFile.Name}' is in the way of this upload.");
        }

        if (offset == 0)
        {
            // A new FileStream can't overwrite a hidden file, so a partial file left by a failed upload is deleted first
            partialFile.Delete();
            return FileMode.CreateNew;
        }

        if (!partialFile.Exists || partialFile.Length != offset)
        {
            long receivedBytes = partialFile.Exists ? partialFile.Length : 0;
            throw new ApiException(
                StatusCodes.Status409Conflict,
                $"The upload of '{fileName}' can't continue at byte {offset}, because {receivedBytes} bytes have arrived. Start the upload again.");
        }

        return FileMode.Append;
    }

    /// <summary>
    /// Writes <paramref name="content"/> at the end of the partial file and returns the file's new length. A new partial file
    /// is hidden while it is still open, so no other request can open it in between.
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
    /// <exception cref="ApiException">409 if another upload of the same name finished first</exception>
    private static void RenameFinishedUpload(string partialFilePath, string filePath)
    {
        try
        {
            File.Move(partialFilePath, filePath);
        }
        catch (IOException) when (File.Exists(filePath))
        {
            throw new ApiException(StatusCodes.Status409Conflict, $"File '{Path.GetFileName(filePath)}' already exists in this directory.");
        }

        // The rename keeps the attributes, so the finished file is still hidden until here
        FileAttributes attributes = File.GetAttributes(filePath);
        File.SetAttributes(filePath, attributes.WithoutFlag(FileAttributes.Hidden));
    }

    /// <summary>
    /// The counterpart of <see cref="Enum.HasFlag"/>: returns <paramref name="attributes"/> without <paramref name="flag"/>,
    /// and keeps every other attribute
    /// </summary>
    private static FileAttributes WithoutFlag(this FileAttributes attributes, FileAttributes flag)
    {
        return attributes & ~flag;
    }
}
