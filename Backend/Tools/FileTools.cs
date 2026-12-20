using Backend.Communication.Internal;
using DatabaseORM.Communication.Internal;

namespace Backend.Tools;

public static class FileTools
{
    // A file directory the server may not open counts as empty, instead of failing the list it is in
    private static readonly EnumerationOptions accessibleEntries = new() { AttributesToSkip = FileAttributes.None, IgnoreInaccessible = true };

    /// <summary>
    /// False for hidden and system files and file directories: the listing skips them, and they can't be downloaded
    /// </summary>
    public static bool IsVisible(FileSystemInfo entry)
    {
        return entry.Exists
            && !entry.Attributes.HasFlag(FileAttributes.Hidden)
            && !entry.Attributes.HasFlag(FileAttributes.System);
    }

    public static IEnumerable<FileInfo> GetVisibleFiles(DirectoryInfo fileDirectory)
    {
        return fileDirectory.EnumerateFiles("*", accessibleEntries).Where(IsVisible);
    }

    /// <summary>
    /// Those directly inside a file directory that the account can open. The base one has no path
    /// </summary>
    public static IEnumerable<DirectoryInfo> GetOpenFileDirectories(FileDirectoryAccess access, DirectoryInfo fileDirectory, string? fileDirectoryPath)
    {
        return fileDirectory.EnumerateDirectories("*", accessibleEntries)
            .Where(childFileDirectory => IsVisible(childFileDirectory) && access.CanOpen(JoinFileDirectoryPath(fileDirectoryPath, childFileDirectory.Name)));
    }

    /// <summary>
    /// How many files and file directories the account can see directly inside one
    /// </summary>
    public static int CountItems(FileDirectoryAccess access, DirectoryInfo fileDirectory, string fileDirectoryPath)
    {
        return GetVisibleFiles(fileDirectory).Count() + GetOpenFileDirectories(access, fileDirectory, fileDirectoryPath).Count();
    }

    /// <summary>
    /// The path of a file directory inside another, as the frontend writes it. The base one has no path
    /// </summary>
    public static string JoinFileDirectoryPath(string? fileDirectoryPath, string name)
    {
        return fileDirectoryPath is null ? name : $"{fileDirectoryPath}/{name}";
    }

    /// <exception cref="InvalidOperationException">The base file directory isn't configured, or doesn't exist.</exception>
    public static string GetFullBaseFileDirectoryPath(string? baseFileDirectory)
    {
        return string.IsNullOrWhiteSpace(baseFileDirectory) || !Directory.Exists(baseFileDirectory)
            ? throw new InvalidOperationException("Base location for files is not configured.")
            : Path.GetFullPath(baseFileDirectory);
    }

    /// <summary>
    /// Returns the full path of the requested file directory, which must be asked for by its own name.
    /// Windows opens a file directory by other spellings too ("x\..\Videos", "Videos.", "VIDEOS~1", "Videos::$INDEX_ALLOCATION"),
    /// and the access was checked by name, so another spelling could lead around it.
    /// </summary>
    public static string GetFullPathIfValid(
        bool fileDirectoryAccessAllowed,
        string? baseFileDirectory,
        FileStorageTargetPathDetails targetPathDetails)
    {
        if (!fileDirectoryAccessAllowed)
        {
            throw new ApiException(StatusCodes.Status403Forbidden, "You do not have permission to access this directory.");
        }

        string requestedPath = Path.Combine(GetFullBaseFileDirectoryPath(baseFileDirectory), targetPathDetails.RelativeFileDirectory);

        // Resolving a path spells the file directory out, except after a colon, which no file directory has in its name
        string fullTargetFileDirectoryPath = Path.GetFullPath(requestedPath);
        bool isOwnName = !targetPathDetails.RelativeFileDirectory.Contains(':')
            && requestedPath.Equals(fullTargetFileDirectoryPath, StringComparison.OrdinalIgnoreCase);

        return !isOwnName || !Directory.Exists(fullTargetFileDirectoryPath)
            ? throw new ApiException(StatusCodes.Status404NotFound, "This file or directory does not exist.")
            : fullTargetFileDirectoryPath;
    }

    /// <summary>
    /// Returns the full path of a file with the given name directly inside the given file directory.
    /// The name comes from the client, so anything that isn't a plain file name
    /// (separators, "..", drive letters, invalid characters) is rejected.
    /// </summary>
    public static string GetFilePathInFileDirectory(string fileDirectoryPath, string? fileName)
    {
        if (string.IsNullOrWhiteSpace(fileName)
            || fileName is "." or ".."
            || fileName != Path.GetFileName(fileName)
            || fileName.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0)
        {
            throw new ApiException(StatusCodes.Status400BadRequest, "The file name is not valid.");
        }

        string fullFileDirectoryPath = Path.GetFullPath(fileDirectoryPath);
        string fullFilePath = Path.GetFullPath(Path.Combine(fullFileDirectoryPath, fileName));

        string? parentFileDirectoryPath = Path.GetDirectoryName(fullFilePath);
        return parentFileDirectoryPath is null || !IsSameFileDirectory(parentFileDirectoryPath, fullFileDirectoryPath)
            ? throw new ApiException(StatusCodes.Status400BadRequest, "The file name is not valid.")
            : fullFilePath;
    }

    private static bool IsSameFileDirectory(string firstPath, string secondPath)
    {
        return string.Equals(
            Path.TrimEndingDirectorySeparator(firstPath),
            Path.TrimEndingDirectorySeparator(secondPath),
            StringComparison.OrdinalIgnoreCase);
    }
}
