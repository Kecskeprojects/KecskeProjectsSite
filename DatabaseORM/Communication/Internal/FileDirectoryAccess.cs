using DatabaseORM.Communication.Resource;
using DatabaseORM.Constants;

namespace DatabaseORM.Communication.Internal;

/// <summary>
/// What an account can open, by the rows of the database. Paths are relative to the base file directory, with "/" separators
/// </summary>
public class FileDirectoryAccess(LoggedInAccount loggedInAccount, List<FileDirectoryResource> fileDirectories)
{
    /// <summary>
    /// A path starts in a category, and the account must be let in by every row on it. A file directory without a row is
    /// as open as the one it is in.
    /// </summary>
    public bool CanOpen(string fileDirectoryPath)
    {
        List<FileDirectoryResource> rowsOnPath = fileDirectories.Where(row => IsSameOrInside(row.Path, fileDirectoryPath)).ToList();
        return rowsOnPath.Any(row => IsCategory(row.Path)) && rowsOnPath.All(IsOpen);
    }

    /// <summary>
    /// The roles of its own row. Empty without a row, or when that is open to every account
    /// </summary>
    public List<string> GetRoles(string fileDirectoryPath)
    {
        FileDirectoryResource? ownRow = fileDirectories.Find(row => row.Path.Equals(fileDirectoryPath, StringComparison.OrdinalIgnoreCase));
        return ownRow?.Roles ?? [];
    }

    public static bool IsCategory(string fileDirectoryPath)
    {
        return !fileDirectoryPath.Contains('/');
    }

    // Without roles it is open to every account, and an admin gets in anywhere
    private bool IsOpen(FileDirectoryResource fileDirectory)
    {
        return fileDirectory.Roles.Count == 0
            || loggedInAccount.Roles.Contains(RoleConstants.Admin)
            || fileDirectory.Roles.Any(loggedInAccount.Roles.Contains);
    }

    // Ignores the case, as Windows does. The separator at the end keeps "Videos" from being on the path of "Videos 2"
    private static bool IsSameOrInside(string parentPath, string fileDirectoryPath)
    {
        return $"{fileDirectoryPath}/".StartsWith($"{parentPath}/", StringComparison.OrdinalIgnoreCase);
    }
}
