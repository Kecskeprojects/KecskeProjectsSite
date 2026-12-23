using Backend.Communication.Internal;
using System.Security.Cryptography;
using System.Text;

namespace Backend.Tools;

public static class FileTools
{
    // A file directory the server may not open counts as empty, instead of failing the list it is in
    private static readonly EnumerationOptions accessibleEntries = new() { AttributesToSkip = FileAttributes.None, IgnoreInaccessible = true };

    public static IEnumerable<FileInfo> EnumerateFiles(DirectoryInfo fileDirectory)
    {
        return fileDirectory.EnumerateFiles("*", accessibleEntries);
    }

    public static IEnumerable<DirectoryInfo> EnumerateFileDirectories(DirectoryInfo fileDirectory)
    {
        return fileDirectory.EnumerateDirectories("*", accessibleEntries);
    }

    // Both in one pass, as each of the above goes through everything in the file directory
    public static IEnumerable<FileSystemInfo> EnumerateFilesAndFileDirectories(DirectoryInfo fileDirectory)
    {
        return fileDirectory.EnumerateFileSystemInfos("*", accessibleEntries);
    }

    public static string JoinFileDirectoryPath(string? fileDirectoryPath, string name)
    {
        return fileDirectoryPath is null ? name : $"{fileDirectoryPath}/{name}";
    }

    public static string GetFullBaseFileDirectoryPath(string? baseFileDirectory)
    {
        return string.IsNullOrWhiteSpace(baseFileDirectory) || !Directory.Exists(baseFileDirectory)
            ? throw new InvalidOperationException("Base location for files is not configured.")
            : Path.GetFullPath(baseFileDirectory);
    }

    // Null for any other spelling Windows opens it by ("Videos.", "x/../Videos", "VIDEOS~1"), as the access is checked by name
    public static string? GetFullPath(string fullBaseFileDirectoryPath, string fileDirectoryPath)
    {
        string requestedPath = Path.Join(fullBaseFileDirectoryPath, fileDirectoryPath.Replace('/', '\\'));

        // Resolving the path doesn't show these three, so they are looked for in what was asked
        string fullPath = Path.TrimEndingDirectorySeparator(Path.GetFullPath(requestedPath));
        bool isOwnName = fileDirectoryPath.IndexOfAny([':', '\\']) < 0
            && !fileDirectoryPath.StartsWith('/')
            && requestedPath.Equals(fullPath, StringComparison.OrdinalIgnoreCase);

        return isOwnName && Directory.Exists(fullPath) ? fullPath : null;
    }

    // The name comes from the client, so only a plain file name is let through
    public static string GetFilePathInFileDirectory(string fileDirectoryPath, string? fileName)
    {
        string filePath = Path.Join(fileDirectoryPath, fileName);

        // Windows takes "x.txt." for "x.txt", and "NUL" for a device: then the resolved path is another one
        bool isPlainName = !string.IsNullOrEmpty(fileName)
            && fileName.IndexOfAny(Path.GetInvalidFileNameChars()) < 0
            && filePath.Equals(Path.GetFullPath(filePath), StringComparison.OrdinalIgnoreCase);

        return isPlainName ? filePath : throw new ApiException(StatusCodes.Status400BadRequest, "The file name is not valid.");
    }

    // In lower case, as Windows ignores the case of a path
    public static string GetPathHash(string fullPath)
    {
        return Convert.ToHexStringLower(MD5.HashData(Encoding.UTF8.GetBytes(fullPath.ToLowerInvariant())));
    }

    public static void CreateHiddenDirectory(string path)
    {
        DirectoryInfo directory = new(path);
        if (!directory.Exists)
        {
            directory.Create();
            directory.Attributes |= FileAttributes.Hidden;
        }
    }
}
