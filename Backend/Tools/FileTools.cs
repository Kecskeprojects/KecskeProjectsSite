using Backend.Communication.Internal;

namespace Backend.Tools;

public static class FileTools
{
    // An upload is written to a hidden "<name>.partial" file next to its target, which the listing and downloads skip like
    // every hidden file, and gets its real name once all of it has arrived
    private const string PartialUploadSuffix = ".partial";

    /// <summary>
    /// False for hidden and system files and folders: the listing skips them, and they can't be downloaded
    /// </summary>
    public static bool IsVisible(FileSystemInfo entry)
    {
        return entry.Exists
            && !entry.Attributes.HasFlag(FileAttributes.Hidden)
            && !entry.Attributes.HasFlag(FileAttributes.System);
    }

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
        if (offset < 0 || totalSize < 0 || offset > totalSize)
        {
            throw new ApiException(StatusCodes.Status400BadRequest, $"The upload of '{fileName}' has an invalid position or size.");
        }

        if (File.Exists(filePath))
        {
            throw new ApiException(StatusCodes.Status409Conflict, $"File '{fileName}' already exists in this directory.");
        }

        FileInfo partialFile = new(filePath + PartialUploadSuffix);
        if (partialFile.Exists && !partialFile.Attributes.HasFlag(FileAttributes.Hidden))
        {
            // A visible file of that name wasn't made by an upload, so it must not be replaced or appended to
            throw new ApiException(StatusCodes.Status409Conflict, $"File '{partialFile.Name}' is in the way of this upload.");
        }

        FileMode mode = FileMode.Append;
        if (offset == 0)
        {
            // A new FileStream can't overwrite a hidden file, so a partial file left by a failed upload is deleted first
            partialFile.Delete();
            mode = FileMode.CreateNew;
        }
        else if (!partialFile.Exists || partialFile.Length != offset)
        {
            long receivedBytes = partialFile.Exists ? partialFile.Length : 0;
            throw new ApiException(
                StatusCodes.Status409Conflict,
                $"The upload of '{fileName}' can't continue at byte {offset}, because {receivedBytes} bytes have arrived. Start the upload again.");
        }

        long writtenLength;
        await using (FileStream stream = new(partialFile.FullName, mode, FileAccess.Write, FileShare.None, bufferSize: 16 * 1024 * 1024, useAsync: true))
        {
            if (mode == FileMode.CreateNew)
            {
                File.SetAttributes(partialFile.FullName, FileAttributes.Hidden);
            }

            await content.CopyToAsync(stream, cancellationToken);
            writtenLength = stream.Length;
        }

        if (writtenLength > totalSize)
        {
            File.Delete(partialFile.FullName);
            throw new ApiException(StatusCodes.Status400BadRequest, $"The upload of '{fileName}' is larger than its stated size of {totalSize} bytes.");
        }

        if (writtenLength < totalSize)
        {
            return false;
        }

        try
        {
            File.Move(partialFile.FullName, filePath);
        }
        catch (IOException) when (File.Exists(filePath))
        {
            // Another upload of the same name finished first
            throw new ApiException(StatusCodes.Status409Conflict, $"File '{fileName}' already exists in this directory.");
        }

        // The rename keeps the attributes, so the finished file is still hidden until here
        FileAttributes attributes = File.GetAttributes(filePath);
        File.SetAttributes(filePath, attributes.WithoutFlag(FileAttributes.Hidden));
        return true;
    }

    public static string GetFullPathIfValid(
        bool directoryAccessAllowed,
        string? baseDirectory,
        FileStorageTargetPathDetails targetPathDetails)
    {
        if (!directoryAccessAllowed)
        {
            throw new ApiException(StatusCodes.Status403Forbidden, "You do not have permission to access this directory.");
        }

        if (string.IsNullOrWhiteSpace(baseDirectory) || !Directory.Exists(baseDirectory))
        {
            throw new InvalidOperationException("Base location for files is not configured.");
        }

        string fullCategoryDirectoryPath = Path.GetFullPath(Path.Combine(baseDirectory, targetPathDetails.RootDirectory));
        string fullTargetDirectoryPath = Path.GetFullPath(Path.Combine(baseDirectory, targetPathDetails.RelativeDirectory));

        return !IsSameOrInsideDirectory(fullCategoryDirectoryPath, fullTargetDirectoryPath) || !Directory.Exists(fullTargetDirectoryPath)
            ? throw new ApiException(StatusCodes.Status404NotFound, "This file or directory does not exist.")
            : fullTargetDirectoryPath;
    }

    /// <summary>
    /// Returns the full path of a file with the given name directly inside the given directory.
    /// The name comes from the client, so anything that isn't a plain file name
    /// (separators, "..", drive letters, invalid characters) is rejected.
    /// </summary>
    public static string GetFilePathInDirectory(string directoryPath, string? fileName)
    {
        if (string.IsNullOrWhiteSpace(fileName)
            || fileName is "." or ".."
            || fileName != Path.GetFileName(fileName)
            || fileName.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0)
        {
            throw new ApiException(StatusCodes.Status400BadRequest, "The file name is not valid.");
        }

        string fullDirectoryPath = Path.GetFullPath(directoryPath);
        string fullFilePath = Path.GetFullPath(Path.Combine(fullDirectoryPath, fileName));

        string? parentDirectoryPath = Path.GetDirectoryName(fullFilePath);
        return parentDirectoryPath is null || !IsSameDirectory(parentDirectoryPath, fullDirectoryPath)
            ? throw new ApiException(StatusCodes.Status400BadRequest, "The file name is not valid.")
            : fullFilePath;
    }

    /// <summary>
    /// The path the frontend uses for a directory: the category folder followed by the
    /// folders below it, separated by "/" (e.g. "Videos/2024/Summer")
    /// </summary>
    public static string GetClientSubPath(string? baseDirectory, string categoryDirectory, string? directoryPath)
    {
        string relativePath = GetPathRelativeToCategoryDirectory(baseDirectory, categoryDirectory, directoryPath);

        // Path.GetRelativePath returns "." for the category folder itself
        return relativePath == "."
            ? categoryDirectory
            : $"{categoryDirectory}/{relativePath.Replace(Path.DirectorySeparatorChar, '/')}";
    }

    public static string GetPathRelativeToCategoryDirectory(string? baseDirectory, string categoryDirectory, string? comparedPath)
    {
        string fullCategoryDirectoryPath = Path.GetFullPath(Path.Combine(baseDirectory ?? "", categoryDirectory));
        string relativePath = Path.GetRelativePath(fullCategoryDirectoryPath, comparedPath ?? "");
        return relativePath;
    }

    public static bool IsSameOrInsideDirectory(string fullParentPath, string fullPath)
    {
        string relativePath = Path.GetRelativePath(fullParentPath, fullPath);

        // A path on another drive comes back rooted, a path outside the parent starts with ".."
        return !Path.IsPathRooted(relativePath)
            && relativePath != ".."
            && !relativePath.StartsWith(".." + Path.DirectorySeparatorChar, StringComparison.Ordinal);
    }

    private static bool IsSameDirectory(string firstPath, string secondPath)
    {
        return string.Equals(
            Path.TrimEndingDirectorySeparator(firstPath),
            Path.TrimEndingDirectorySeparator(secondPath),
            StringComparison.OrdinalIgnoreCase);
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
