using Backend.Communication.Internal;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Constants;

namespace Backend.Tools;

// What an account can see and access. Paths are relative to the base file directory, with "/" separators
public static class FileAccessTools
{
    public static string GetFullPathIfAccessible(
        LoggedInAccount loggedInAccount,
        List<FileDirectoryResource> rows,
        string fullBaseFileDirectoryPath,
        string fileDirectoryPath)
    {
        // Before the drive is looked at, so not even the time of the answer tells what is there
        string? refusal = GetRefusal(loggedInAccount, rows, fileDirectoryPath);
        if (refusal is not null)
        {
            throw CreateNoAccessException(refusal);
        }

        string fullPath = FileTools.GetFullPath(fullBaseFileDirectoryPath, fileDirectoryPath)
            ?? throw CreateNoAccessException(Directory.Exists(Path.Join(fullBaseFileDirectoryPath, fileDirectoryPath))
                ? "the path leads to a file directory, but not by its own name"
                : "no file directory has this path");

        return IsVisibleAlongThePath(fullBaseFileDirectoryPath, fileDirectoryPath)
            ? fullPath
            : throw CreateNoAccessException("a file directory on the path is hidden or a system one");
    }

    // Whatever is in another category stays closed, as nothing is accessible without its category's row
    public static List<FileDirectoryResource> GetAllowedRows(IEnumerable<FileDirectoryResource> rows, string[] allowedCategories)
    {
        return rows.Where(row => allowedCategories.Contains(row.Path.Split('/')[0], StringComparer.OrdinalIgnoreCase)).ToList();
    }

    // One answer for whatever keeps the account out, so a typed path tells nothing about what is there
    public static ApiException CreateNoAccessException(string logReason)
    {
        return new ApiException(StatusCodes.Status404NotFound, "This file or directory does not exist, or you have no access to it.", logReason);
    }

    public static IEnumerable<DirectoryInfo> GetAccessibleFileDirectories(
        LoggedInAccount loggedInAccount,
        List<FileDirectoryResource> rows,
        string? fileDirectoryPath,
        IEnumerable<DirectoryInfo> fileDirectories)
    {
        return fileDirectories.Where(fileDirectory => IsVisible(fileDirectory)
            && CanAccess(loggedInAccount, rows, FileTools.JoinFileDirectoryPath(fileDirectoryPath, fileDirectory.Name)));
    }

    public static bool CanAccess(LoggedInAccount loggedInAccount, List<FileDirectoryResource> rows, string fileDirectoryPath)
    {
        return GetRefusal(loggedInAccount, rows, fileDirectoryPath) is null;
    }

    public static List<string> GetRoles(List<FileDirectoryResource> rows, string fileDirectoryPath)
    {
        FileDirectoryResource? ownRow = rows.Find(row => row.Path.Equals(fileDirectoryPath, StringComparison.OrdinalIgnoreCase));
        return ownRow?.Roles ?? [];
    }

    public static bool IsCategory(string fileDirectoryPath)
    {
        return !fileDirectoryPath.Contains('/');
    }

    public static bool IsVisible(FileSystemInfo entry)
    {
        return entry.Exists
            && !entry.Attributes.HasFlag(FileAttributes.Hidden)
            && !entry.Attributes.HasFlag(FileAttributes.System);
    }

    // Not the base file directory itself: a drive's root is hidden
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

    // Null if the account gets in: the path starts in a category, and every row on it lets the account in
    private static string? GetRefusal(LoggedInAccount loggedInAccount, List<FileDirectoryResource> rows, string fileDirectoryPath)
    {
        List<FileDirectoryResource> rowsOnPath = rows.Where(row => IsSameOrInside(row.Path, fileDirectoryPath)).ToList();
        if (!rowsOnPath.Any(row => IsCategory(row.Path)))
        {
            return "the path isn't inside a shared category that the settings allow";
        }

        FileDirectoryResource? refusingRow = rowsOnPath.Find(row => !HasAccess(loggedInAccount, row));
        return refusingRow is null ? null : $"the roles of '{refusingRow.Path}' don't let the account in";
    }

    // Without roles it is accessible to every account
    private static bool HasAccess(LoggedInAccount loggedInAccount, FileDirectoryResource row)
    {
        return row.Roles.Count == 0
            || loggedInAccount.Roles.Contains(RoleConstants.Admin)
            || row.Roles.Any(loggedInAccount.Roles.Contains);
    }

    // The separator at the end keeps "Videos" from being on the path of "Videos 2"
    private static bool IsSameOrInside(string parentPath, string fileDirectoryPath)
    {
        return $"{fileDirectoryPath}/".StartsWith($"{parentPath}/", StringComparison.OrdinalIgnoreCase);
    }
}
