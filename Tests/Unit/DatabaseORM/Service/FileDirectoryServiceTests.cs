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

// Every row comes with its roles, also the one whose path was typed with Windows' own separator. What an account can access
// from them is FileAccessTools' to say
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
    public async Task GetFileDirectoriesAsync_RowsWithRoles_ReturnsEachWithItsRolesAndSlashes()
    {
        List<FileDirectoryResource> rows = await service.GetFileDirectoriesAsync();

        Assert.Equal(
            [("Videos", "Friends, Family"), ("Videos/Private", "Family"), ("Public", "")],
            rows.Select(row => (row.Path, string.Join(", ", row.Roles))));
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
