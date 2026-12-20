using DatabaseORM.Communication.Internal;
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

// Who may open what is FileDirectoryAccess's to say (FileDirectoryAccessTests); these check that it gets every row with its
// roles, also the one whose path was typed with Windows' own separator
[Collection(MapsterGlobalSettingsCollection.Name)]
public class FileDirectoryServiceTests
{
    private readonly FileDirectoryService service;

    public FileDirectoryServiceTests()
    {
        MappingConfiguration.RegisterMappings(TypeAdapterConfig.GlobalSettings);

        IGenericRepository<FileDirectory> repository = Substitute.For<IGenericRepository<FileDirectory>>();
        _ = repository.HasRows(
            NewFileDirectory("Videos", "Friends", "Family"),
            NewFileDirectory(@"Videos\Private", "Family"),
            NewFileDirectory("Public"));
        service = new FileDirectoryService(repository);
    }

    [Fact]
    public async Task GetAccessAsync_AccountWithARole_FollowsTheRowsAndTheirRoles()
    {
        FileDirectoryAccess access = await service.GetAccessAsync(new LoggedInAccount { AccountId = 1, UserName = "kecske", Roles = ["Friends"] });

        Assert.True(access.CanOpen("Videos"));
        Assert.True(access.CanOpen("Public"));
        Assert.False(access.CanOpen("Videos/Private"));
        Assert.Equal(["Friends", "Family"], access.GetRoles("Videos"));
    }

    [Fact]
    public async Task GetCategoryPathsAsync_FileDirectoriesOnTwoLevels_ReturnsTheFirstLevel()
    {
        Assert.Equal(["Videos", "Public"], await service.GetCategoryPathsAsync());
    }

    private static FileDirectory NewFileDirectory(string path, params string[] roleNames)
    {
        FileDirectory fileDirectory = new() { Path = path };
        foreach (string roleName in roleNames)
        {
            fileDirectory.Roles.Add(new Role { Name = roleName });
        }

        return fileDirectory;
    }
}
