using Backend.Communication.Internal;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Constants;

namespace Backend.Tools;

/// <summary>
/// What an account can see and access: the rows of the database decide by the path, and hidden and system entries stay out of
/// sight. Paths are relative to the base file directory, with "/" separators
/// </summary>
public static class FileAccessTools
{
    // One answer for whatever keeps the account out, so a typed path tells nothing about what is there
    private const string NoAccessMessage = "This file or directory does not exist, or you have no access to it.";

    /// <summary>
    /// The one check before anything in a file directory is listed; what is listed is checked as it is
    /// </summary>
    /// <returns>The full path of the file directory asked for</returns>
    /// <exception cref="ApiException">404 if a row on the path keeps the account out, if there is no file directory by that name,
    /// or if it is hidden or inside a hidden one</exception>
    public static string GetFullPathIfAccessible(
        LoggedInAccount loggedInAccount,
        List<FileDirectoryResource> rows,
        string fullBaseFileDirectoryPath,
        FileStorageTargetPathDetails targetPathDetails)
    {
        // Before the drive is looked at, so not even the time of the answer tells what is in a file directory the account can't access
        string? refusal = GetRefusal(loggedInAccount, rows, targetPathDetails.FileDirectoryPath);
        if (refusal is not null)
        {
            throw NoAccessException(refusal);
        }

        // Only the log tells a missing one from another spelling of one that exists
        string fullPath = FileTools.GetFullPath(fullBaseFileDirectoryPath, targetPathDetails)
            ?? throw NoAccessException(Directory.Exists(Path.Combine(fullBaseFileDirectoryPath, targetPathDetails.RelativeFileDirectory))
                ? "the path leads to a file directory, but not by its own name"
                : "no file directory has this path");

        return IsVisibleAlongThePath(fullBaseFileDirectoryPath, targetPathDetails.FileDirectoryPath)
            ? fullPath
            : throw NoAccessException("a file directory on the path is hidden or a system one");
    }

    /// <summary>
    /// The one answer for a file or file directory the account can't see or access, whatever the reason, which only the log gets
    /// </summary>
    public static ApiException NoAccessException(string logReason)
    {
        return new ApiException(StatusCodes.Status404NotFound, NoAccessMessage, logReason);
    }

    /// <summary>
    /// The visible ones the account can access, of those directly inside a file directory. The base one has no path
    /// </summary>
    public static IEnumerable<DirectoryInfo> GetAccessibleFileDirectories(
        LoggedInAccount loggedInAccount,
        List<FileDirectoryResource> rows,
        string? fileDirectoryPath,
        IEnumerable<DirectoryInfo> fileDirectories)
    {
        return fileDirectories.Where(fileDirectory => IsVisible(fileDirectory)
            && CanAccess(loggedInAccount, rows, FileTools.JoinFileDirectoryPath(fileDirectoryPath, fileDirectory.Name)));
    }

    /// <summary>
    /// A path starts in a category, and the account must be let in by every row on it. A file directory without a row is
    /// as accessible as the one it is in.
    /// </summary>
    public static bool CanAccess(LoggedInAccount loggedInAccount, List<FileDirectoryResource> rows, string fileDirectoryPath)
    {
        return GetRefusal(loggedInAccount, rows, fileDirectoryPath) is null;
    }

    /// <summary>
    /// The roles of its own row. Empty without a row, or when that is accessible to every account
    /// </summary>
    public static List<string> GetRoles(List<FileDirectoryResource> rows, string fileDirectoryPath)
    {
        FileDirectoryResource? ownRow = rows.Find(row => row.Path.Equals(fileDirectoryPath, StringComparison.OrdinalIgnoreCase));
        return ownRow?.Roles ?? [];
    }

    public static bool IsCategory(string fileDirectoryPath)
    {
        return !fileDirectoryPath.Contains('/');
    }

    /// <summary>
    /// False for hidden and system files and file directories: the listing skips them, and they can't be downloaded
    /// </summary>
    public static bool IsVisible(FileSystemInfo entry)
    {
        return entry.Exists
            && !entry.Attributes.HasFlag(FileAttributes.Hidden)
            && !entry.Attributes.HasFlag(FileAttributes.System);
    }

    // The lists leave a hidden file directory out, so it isn't accessible by its path either. Not the base one: a drive's root is hidden
    private static bool IsVisibleAlongThePath(string fullBaseFileDirectoryPath, string fileDirectoryPath)
    {
        string path = fullBaseFileDirectoryPath;
        foreach (string name in fileDirectoryPath.Split('/'))
        {
            path = Path.Combine(path, name);
            if (!IsVisible(new DirectoryInfo(path)))
            {
                return false;
            }
        }

        return true;
    }

    // Why the account can't access the path, for the log, or null if it can
    private static string? GetRefusal(LoggedInAccount loggedInAccount, List<FileDirectoryResource> rows, string fileDirectoryPath)
    {
        List<FileDirectoryResource> rowsOnPath = rows.Where(row => IsSameOrInside(row.Path, fileDirectoryPath)).ToList();
        if (!rowsOnPath.Any(row => IsCategory(row.Path)))
        {
            return "the path isn't inside a category";
        }

        FileDirectoryResource? refusingRow = rowsOnPath.Find(row => !HasAccess(loggedInAccount, row));
        return refusingRow is null ? null : $"the roles of '{refusingRow.Path}' don't let the account in";
    }

    // Without roles it is accessible to every account, and an admin gets in anywhere
    private static bool HasAccess(LoggedInAccount loggedInAccount, FileDirectoryResource row)
    {
        return row.Roles.Count == 0
            || loggedInAccount.Roles.Contains(RoleConstants.Admin)
            || row.Roles.Any(loggedInAccount.Roles.Contains);
    }

    // Ignores the case, as Windows does. The separator at the end keeps "Videos" from being on the path of "Videos 2"
    private static bool IsSameOrInside(string parentPath, string fileDirectoryPath)
    {
        return $"{fileDirectoryPath}/".StartsWith($"{parentPath}/", StringComparison.OrdinalIgnoreCase);
    }
}
