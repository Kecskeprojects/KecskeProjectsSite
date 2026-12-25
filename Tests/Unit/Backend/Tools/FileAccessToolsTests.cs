using Backend.Communication.Internal;
using Backend.Tools;
using DatabaseORM.Communication.Resource;
using Tests.Common.Tools;

namespace Tests.Unit.Backend.Tools;

// The rows: "Videos" for Friends and Family, with "Videos/Private" for Family and "Videos/Private/Open" without roles; "Public"
// without roles; "Music/Mixes", although "Music" has no row
public sealed class FileAccessToolsTests : IDisposable
{
    private static readonly List<FileDirectoryResource> rows =
    [
        NewRow("Videos", "Friends", "Family"),
        NewRow("Videos/Private", "Family"),
        NewRow("Videos/Private/Open"),
        NewRow("Public"),
        NewRow("Music/Mixes"),
    ];

    private readonly TemporaryDirectory directory = new();

    public void Dispose()
    {
        directory.Dispose();
    }

    #region GetFullPathIfAccessible
    [Fact]
    public void GetFullPathIfAccessible_FileDirectoryTheAccountCanAccess_ReturnsItsFullPath()
    {
        string fileDirectory = directory.CreateFileDirectory("Videos", "2024");

        Assert.Equal(fileDirectory, GetFullPathIfAccessible("Videos/2024", "Friends"));
    }

    // Also when it is missing, so the answer doesn't tell what is in a file directory the account can't access
    [Theory]
    [InlineData("Videos/Private")]
    [InlineData("Videos/Private/Missing")]
    public void GetFullPathIfAccessible_RestrictedFileDirectoryOnThePath_Throws404(string fileDirectoryPath)
    {
        _ = directory.CreateFileDirectory("Videos", "Private");

        ApiException exception = Assert.Throws<ApiException>(() => GetFullPathIfAccessible(fileDirectoryPath, "Friends"));

        NoAccess.AssertRefusal(exception, "the roles of 'Videos/Private' don't let the account in");
    }

    // A row deeper than a category doesn't make a category of it, and the base file directory can be a whole drive
    [Theory]
    [InlineData("Music")]
    [InlineData("Music/Mixes")]
    [InlineData("Windows")]
    [InlineData("")]
    public void GetFullPathIfAccessible_OutsideTheCategories_Throws404(string fileDirectoryPath)
    {
        _ = directory.CreateFileDirectory(fileDirectoryPath.Split('/'));

        ApiException exception = Assert.Throws<ApiException>(() => GetFullPathIfAccessible(fileDirectoryPath, "Admin"));

        NoAccess.AssertRefusal(exception, "the path isn't inside a category");
    }

    // All but the first pass the rows as another file directory, and Windows would open "Private" for them
    [Theory]
    [InlineData("Videos/2024", "no file directory has this path")]
    [InlineData("Videos/Private.", "the path leads to a file directory, but not by its own name")]
    [InlineData("Videos//Private", "the path leads to a file directory, but not by its own name")]
    [InlineData(@"Videos/2024\..\Private", "the path leads to a file directory, but not by its own name")]
    public void GetFullPathIfAccessible_MissingOrAnotherSpelling_Throws404(string fileDirectoryPath, string expectedLogReason)
    {
        _ = directory.CreateFileDirectory("Videos", "Private");

        ApiException exception = Assert.Throws<ApiException>(() => GetFullPathIfAccessible(fileDirectoryPath, "Friends"));

        NoAccess.AssertRefusal(exception, expectedLogReason);
    }

    // The lists leave them out, so they aren't accessible by their paths either, nor what is inside them
    [Theory]
    [InlineData("Videos/.thumbnails")]
    [InlineData("Videos/.thumbnails/2024")]
    [InlineData("Public")]
    public void GetFullPathIfAccessible_HiddenFileDirectoryOnThePath_Throws404(string fileDirectoryPath)
    {
        _ = directory.CreateFileDirectory("Videos", ".thumbnails", "2024");
        DirectoryInfo thumbnails = new(directory.PathOf("Videos", ".thumbnails"));
        DirectoryInfo category = new(directory.CreateFileDirectory("Public"));
        thumbnails.Attributes |= FileAttributes.Hidden;
        category.Attributes |= FileAttributes.Hidden;

        ApiException exception = Assert.Throws<ApiException>(() => GetFullPathIfAccessible(fileDirectoryPath, "Admin"));

        NoAccess.AssertRefusal(exception, "a file directory on the path is hidden or a system one");
    }
    #endregion

    #region ThrowIfNotShareable
    // The last two have a row already, and are saved with other roles
    [Theory]
    [InlineData("Pictures")]
    [InlineData("Videos/2024")]
    [InlineData("Videos")]
    [InlineData("Videos/Private")]
    public void ThrowIfNotShareable_NewCategoryOrFileDirectoryInACategory_LetsItThrough(string fileDirectoryPath)
    {
        _ = directory.CreateFileDirectory(fileDirectoryPath.Split('/'));

        ThrowIfNotShareable(fileDirectoryPath);
    }

    // The same refusal for all of them, although only one is missing
    [Theory]
    [InlineData("Secret", "the category is a forbidden one")]
    [InlineData("SECRET/Inside", "the category is a forbidden one")]
    [InlineData("Secret.", "the path leads to a file directory, but not by its own name")]
    [InlineData("Missing", "no file directory has this path")]
    [InlineData("Unshared/2024", "the path isn't inside a category")]
    [InlineData("Hidden", "a file directory on the path is hidden or a system one")]
    public void ThrowIfNotShareable_AnythingElse_Throws404(string fileDirectoryPath, string expectedLogReason)
    {
        _ = directory.CreateFileDirectory("Secret", "Inside");
        _ = directory.CreateFileDirectory("Unshared", "2024");
        DirectoryInfo hidden = new(directory.CreateFileDirectory("Hidden"));
        hidden.Attributes |= FileAttributes.Hidden;

        ApiException exception = Assert.Throws<ApiException>(() => ThrowIfNotShareable(fileDirectoryPath));

        NoAccess.AssertRefusal(exception, expectedLogReason);
    }
    #endregion

    #region CanAccess
    [Theory]
    [InlineData("Videos", "Friends", true)]
    [InlineData("Videos", "Uploader", false)]
    [InlineData("Public", "Uploader", true)]
    // A file directory without a row is as accessible as the one it is in
    [InlineData("Videos/2024/Summer", "Friends", true)]
    [InlineData("Videos/2024/Summer", "Uploader", false)]
    public void CanAccess_AccountWithARole_NeedsOneOfTheFileDirectoriesRolesOrNone(string fileDirectoryPath, string role, bool expected)
    {
        Assert.Equal(expected, CanAccess(fileDirectoryPath, role));
    }

    [Theory]
    [InlineData("Videos/Private", "Friends", false)]
    [InlineData("Videos/Private/2024", "Friends", false)]
    [InlineData("Videos/Private/2024", "Family", true)]
    // A file directory without roles doesn't lift the restriction of the one it is in
    [InlineData("Videos/Private/Open", "Friends", false)]
    [InlineData("Videos/Private/Open", "Family", true)]
    // Only the beginning of the name is the same
    [InlineData("Videos/Private old", "Friends", true)]
    public void CanAccess_RestrictedFileDirectoryOnThePath_NeedsEveryOneOfThem(string fileDirectoryPath, string role, bool expected)
    {
        Assert.Equal(expected, CanAccess(fileDirectoryPath, role));
    }

    // Windows opens the file directory whatever the case, so the restriction has to hold too
    [Theory]
    [InlineData("videos", true)]
    [InlineData("videos/PRIVATE", false)]
    public void CanAccess_NameInAnotherCase_IsTheSameFileDirectory(string fileDirectoryPath, bool expected)
    {
        Assert.Equal(expected, CanAccess(fileDirectoryPath, "Friends"));
    }

    [Theory]
    [InlineData("Videos", true)]
    [InlineData("Videos/Private", true)]
    [InlineData("Program Files", false)]
    [InlineData("Music", false)]
    [InlineData("Music/Mixes", false)]
    public void CanAccess_Admin_AccessesEverythingInAFirstLevelFileDirectory(string fileDirectoryPath, bool expected)
    {
        Assert.Equal(expected, CanAccess(fileDirectoryPath, "Admin"));
    }

    [Theory]
    [InlineData("Videos", false)]
    [InlineData("Public", true)]
    public void CanAccess_AccountWithoutRoles_AccessesOnlyTheFileDirectoriesWithoutRoles(string fileDirectoryPath, bool expected)
    {
        Assert.Equal(expected, CanAccess(fileDirectoryPath));
    }
    #endregion

    #region GetRoles
    [Theory]
    [InlineData("Videos", "Friends, Family")]
    [InlineData("videos/private", "Family")]
    [InlineData("Public", "")]
    // Only its own row counts, not the one above it
    [InlineData("Videos/2024", "")]
    public void GetRoles_FileDirectory_ReturnsThoseOfItsOwnRow(string fileDirectoryPath, string expected)
    {
        Assert.Equal(expected, string.Join(", ", FileAccessTools.GetRoles(rows, fileDirectoryPath)));
    }
    #endregion

    #region IsVisible
    [Fact]
    public void IsVisible_PlainFile_ReturnsTrue()
    {
        string path = directory.PathOf("video.mp4");
        File.WriteAllText(path, "x");

        Assert.True(FileAccessTools.IsVisible(new FileInfo(path)));
    }

    [Theory]
    [InlineData(FileAttributes.Hidden)]
    [InlineData(FileAttributes.System)]
    public void IsVisible_HiddenOrSystemFile_ReturnsFalse(FileAttributes attribute)
    {
        string path = directory.PathOf("desktop.ini");
        File.WriteAllText(path, "x");
        File.SetAttributes(path, attribute);

        Assert.False(FileAccessTools.IsVisible(new FileInfo(path)));
    }

    [Fact]
    public void IsVisible_HiddenFileDirectory_ReturnsFalse()
    {
        DirectoryInfo fileDirectory = new(directory.CreateFileDirectory(".thumbnails"));
        fileDirectory.Attributes |= FileAttributes.Hidden;

        Assert.False(FileAccessTools.IsVisible(fileDirectory));
    }

    [Fact]
    public void IsVisible_MissingFile_ReturnsFalse()
    {
        Assert.False(FileAccessTools.IsVisible(new FileInfo(directory.PathOf("missing.mp4"))));
    }
    #endregion

    // As the admin, with "Secret" as the forbidden category
    private void ThrowIfNotShareable(string fileDirectoryPath)
    {
        FileAccessTools.ThrowIfNotShareable(Account(["Admin"]), rows, ["Secret"], directory.FullPath, fileDirectoryPath);
    }

    private string GetFullPathIfAccessible(string fileDirectoryPath, params string[] roles)
    {
        return FileAccessTools.GetFullPathIfAccessible(Account(roles), rows, directory.FullPath, fileDirectoryPath);
    }

    private static bool CanAccess(string fileDirectoryPath, params string[] roles)
    {
        return FileAccessTools.CanAccess(Account(roles), rows, fileDirectoryPath);
    }

    private static LoggedInAccount Account(string[] roles)
    {
        return new LoggedInAccount { AccountId = 1, UserName = "kecske", Roles = roles.ToList() };
    }

    private static FileDirectoryResource NewRow(string path, params string[] roles)
    {
        return new FileDirectoryResource { Path = path, Roles = roles.ToList() };
    }
}
