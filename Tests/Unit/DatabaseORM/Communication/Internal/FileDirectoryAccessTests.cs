using DatabaseORM.Communication.Internal;
using DatabaseORM.Communication.Resource;

namespace Tests.Unit.DatabaseORM.Communication.Internal;

// The rows: "Videos" for Friends and Family, with "Videos/Private" for Family and "Videos/Private/Open" without roles; "Public"
// without roles; "Music/Mixes", although "Music" has no row
public class FileDirectoryAccessTests
{
    private static readonly List<FileDirectoryResource> fileDirectories =
    [
        NewFileDirectory("Videos", "Friends", "Family"),
        NewFileDirectory("Videos/Private", "Family"),
        NewFileDirectory("Videos/Private/Open"),
        NewFileDirectory("Public"),
        NewFileDirectory("Music/Mixes"),
    ];

    [Theory]
    [InlineData("Videos", "Friends", true)]
    [InlineData("Videos", "Uploader", false)]
    [InlineData("Public", "Uploader", true)]
    // A file directory without a row is as open as the one it is in
    [InlineData("Videos/2024/Summer", "Friends", true)]
    [InlineData("Videos/2024/Summer", "Uploader", false)]
    public void CanOpen_AccountWithARole_NeedsOneOfTheFileDirectoriesRolesOrNone(string fileDirectoryPath, string role, bool expected)
    {
        Assert.Equal(expected, AccessWith(role).CanOpen(fileDirectoryPath));
    }

    [Theory]
    [InlineData("Videos/Private", "Friends", false)]
    [InlineData("Videos/Private/2024", "Friends", false)]
    [InlineData("Videos/Private/2024", "Family", true)]
    // A file directory without roles doesn't open the restricted one it is in
    [InlineData("Videos/Private/Open", "Friends", false)]
    [InlineData("Videos/Private/Open", "Family", true)]
    // Only the beginning of the name is the same
    [InlineData("Videos/Private old", "Friends", true)]
    public void CanOpen_RestrictedFileDirectoryOnThePath_NeedsEveryOneOfThem(string fileDirectoryPath, string role, bool expected)
    {
        Assert.Equal(expected, AccessWith(role).CanOpen(fileDirectoryPath));
    }

    // Windows opens the file directory whatever the case, so the restriction has to hold too
    [Theory]
    [InlineData("videos", true)]
    [InlineData("videos/PRIVATE", false)]
    public void CanOpen_NameInAnotherCase_IsTheSameFileDirectory(string fileDirectoryPath, bool expected)
    {
        Assert.Equal(expected, AccessWith("Friends").CanOpen(fileDirectoryPath));
    }

    [Theory]
    [InlineData("Videos", true)]
    [InlineData("Videos/Private", true)]
    [InlineData("Program Files", false)]
    [InlineData("Music", false)]
    [InlineData("Music/Mixes", false)]
    public void CanOpen_Admin_OpensEverythingInAFirstLevelFileDirectory(string fileDirectoryPath, bool expected)
    {
        Assert.Equal(expected, AccessWith("Admin").CanOpen(fileDirectoryPath));
    }

    [Theory]
    [InlineData("Videos", false)]
    [InlineData("Public", true)]
    public void CanOpen_AccountWithoutRoles_OpensOnlyTheFileDirectoriesWithoutRoles(string fileDirectoryPath, bool expected)
    {
        Assert.Equal(expected, AccessWith().CanOpen(fileDirectoryPath));
    }

    [Theory]
    [InlineData("Videos", "Friends, Family")]
    [InlineData("videos/private", "Family")]
    [InlineData("Public", "")]
    // Only its own row counts, not the one above it
    [InlineData("Videos/2024", "")]
    public void GetRoles_FileDirectory_ReturnsThoseOfItsOwnRow(string fileDirectoryPath, string expected)
    {
        Assert.Equal(expected, string.Join(", ", AccessWith("Admin").GetRoles(fileDirectoryPath)));
    }

    private static FileDirectoryAccess AccessWith(params string[] roles)
    {
        return new FileDirectoryAccess(new LoggedInAccount { AccountId = 1, UserName = "kecske", Roles = roles.ToList() }, fileDirectories);
    }

    private static FileDirectoryResource NewFileDirectory(string path, params string[] roles)
    {
        return new FileDirectoryResource { Path = path, Roles = roles.ToList() };
    }
}
