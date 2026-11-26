using DatabaseORM.Communication.Resource;
using DatabaseORM.Interface.Repository;
using DatabaseORM.Mapping.MappingProfiles;
using DatabaseORM.Model;
using DatabaseORM.Service;
using Mapster;
using NSubstitute;
using Tests.Common.Tools;
using Tests.Mocks.Database;

namespace Tests.Unit.DatabaseORM.Service;

// A category folder is open to an account with one of its roles, and to every logged-in account if it has no roles
[Collection(MapsterGlobalSettingsCollection.Name)]
public class FileDirectoryServiceTests
{
    private readonly FileDirectoryService service;

    public FileDirectoryServiceTests()
    {
        MappingConfiguration.RegisterMappings(TypeAdapterConfig.GlobalSettings);

        IGenericRepository<FileDirectory> repository = Substitute.For<IGenericRepository<FileDirectory>>();
        _ = repository.HasRows(
            NewDirectory(1, "Videos", "Admin", "Family"),
            NewDirectory(2, "Music", "Family"),
            NewDirectory(3, "Public"));
        service = new FileDirectoryService(repository);
    }

    [Theory]
    [InlineData("Videos", "Admin", true)]
    [InlineData("Videos", "Family", true)]
    [InlineData("Music", "Admin", false)]
    [InlineData("Public", "Admin", true)]
    [InlineData("Missing", "Admin", false)]
    public async Task AccountHasAccessToDirectoryAsync_AccountWithARole_NeedsOneOfTheDirectorysRolesOrNone(
        string categoryDirectory,
        string role,
        bool expected)
    {
        Assert.Equal(expected, await service.AccountHasAccessToDirectoryAsync(AccountWith(role), categoryDirectory));
    }

    [Theory]
    [InlineData("Videos", false)]
    [InlineData("Public", true)]
    public async Task AccountHasAccessToDirectoryAsync_AccountWithoutRoles_GetsOnlyTheOpenDirectories(string categoryDirectory, bool expected)
    {
        Assert.Equal(expected, await service.AccountHasAccessToDirectoryAsync(AccountWith(), categoryDirectory));
    }

    [Fact]
    public async Task GetAccountAccessibleDirectoriesAsync_AccountWithARole_ReturnsItsDirectoriesAndTheOpenOnes()
    {
        List<FileDirectoryResource> directories = await service.GetAccountAccessibleDirectoriesAsync(AccountWith("Admin"));

        string?[] expectedPaths = ["Videos", "Public"];
        Assert.Equal(expectedPaths, directories.Select(directory => directory.RelativePath));
        Assert.Equal("Videos display name", directories[0].DisplayName);
    }

    private static LoggedInAccount AccountWith(params string[] roles)
    {
        return new LoggedInAccount { AccountId = 1, UserName = "kecske", Roles = roles.ToList() };
    }

    private static FileDirectory NewDirectory(int id, string relativePath, params string[] roleNames)
    {
        FileDirectory directory = new() { FileDirectoryId = id, RelativePath = relativePath, DisplayName = $"{relativePath} display name" };
        foreach (string roleName in roleNames)
        {
            directory.Roles.Add(new Role { Name = roleName });
        }

        return directory;
    }
}
