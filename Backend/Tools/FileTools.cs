using Backend.Communication.Internal;
using System.Security.Cryptography;
using System.Text;

namespace Backend.Tools;

public static class FileTools
{
    // A file directory the server may not open counts as empty, instead of failing the list it is in
    private static readonly EnumerationOptions accessibleEntries = new() { AttributesToSkip = FileAttributes.None, IgnoreInaccessible = true };

    /// <summary>
    /// Every file directly inside a file directory, the hidden ones too
    /// </summary>
    public static IEnumerable<FileInfo> GetFiles(DirectoryInfo fileDirectory)
    {
        return fileDirectory.EnumerateFiles("*", accessibleEntries);
    }

    /// <summary>
    /// Every file directory directly inside another, the hidden ones and those the account can't access too
    /// </summary>
    public static IEnumerable<DirectoryInfo> GetFileDirectories(DirectoryInfo fileDirectory)
    {
        return fileDirectory.EnumerateDirectories("*", accessibleEntries);
    }

    /// <summary>
    /// Both of the above in one pass, for what needs both: asking for each goes through everything in the file directory
    /// </summary>
    public static IEnumerable<FileSystemInfo> GetFilesAndFileDirectories(DirectoryInfo fileDirectory)
    {
        return fileDirectory.EnumerateFileSystemInfos("*", accessibleEntries);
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
    /// The full path of the file directory asked for, or null if there is none by that name. Windows opens a file directory by
    /// other spellings too ("x/../Videos", "Videos//2024", "Videos\2024", "Videos.", "VIDEOS~1", "Videos::$INDEX_ALLOCATION"),
    /// and the access is checked by name, so another spelling counts as missing.
    /// </summary>
    public static string? GetFullPath(string fullBaseFileDirectoryPath, string fileDirectoryPath)
    {
        string requestedPath = Path.Join(fullBaseFileDirectoryPath, fileDirectoryPath.Replace('/', '\\'));

        // Resolving a path spells the file directory out, except after a colon, which no file directory has in its name. A "\" and a
        // leading "/" don't show in the requested path any more, so they are looked for in what was asked
        string fullPath = Path.TrimEndingDirectorySeparator(Path.GetFullPath(requestedPath));
        bool isOwnName = fileDirectoryPath.IndexOfAny([':', '\\']) < 0
            && !fileDirectoryPath.StartsWith('/')
            && requestedPath.Equals(fullPath, StringComparison.OrdinalIgnoreCase);

        return isOwnName && Directory.Exists(fullPath) ? fullPath : null;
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

    /// <summary>
    /// A name for what is kept for a file: its thumbnail and its unfinished upload. The path is lower-cased first, as Windows
    /// ignores the case, and with the invariant culture, so the name doesn't depend on the server's
    /// </summary>
    public static string GetPathHash(string fullPath)
    {
        return Convert.ToHexStringLower(MD5.HashData(Encoding.UTF8.GetBytes(fullPath.ToLowerInvariant())));
    }

    /// <summary>
    /// Makes a folder of the backend's own in the base file directory, if it isn't there yet. Hidden, so it isn't in the way there
    /// </summary>
    public static void CreateHiddenDirectory(string path)
    {
        DirectoryInfo directory = new(path);
        if (!directory.Exists)
        {
            directory.Create();
            directory.Attributes |= FileAttributes.Hidden;
        }
    }

    private static bool IsSameFileDirectory(string firstPath, string secondPath)
    {
        return string.Equals(
            Path.TrimEndingDirectorySeparator(firstPath),
            Path.TrimEndingDirectorySeparator(secondPath),
            StringComparison.OrdinalIgnoreCase);
    }
}
