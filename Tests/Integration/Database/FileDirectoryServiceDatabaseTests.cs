using DatabaseORM.Communication.Internal;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Interface.Service;
using DatabaseORM.Model;
using Microsoft.Extensions.DependencyInjection;
using Tests.Common.Tools;

namespace Tests.Integration.Database;

// FileDirectoryService on SQL Server: the rows come with their roles, through the join table
[Collection(MapsterGlobalSettingsCollection.Name)]
public sealed class FileDirectoryServiceDatabaseTests(LocalDatabase database) : IClassFixture<LocalDatabase>, IAsyncLifetime
{
    public async ValueTask InitializeAsync()
    {
        await database.ResetAsync();

        Role friends = new() { Name = "Friends" };
        Role family = new() { Name = "Family" };
        FileDirectory videos = new() { Path = "Videos" };
        videos.Roles.Add(friends);
        videos.Roles.Add(family);
        FileDirectory restricted = new() { Path = "Videos/Private" };
        restricted.Roles.Add(family);
        await database.AddAsync(videos, restricted, new FileDirectory { Path = "Public" });
    }

    public ValueTask DisposeAsync()
    {
        return ValueTask.CompletedTask;
    }

    [Theory]
    [InlineData("Videos", "Friends", true)]
    [InlineData("Videos/Private", "Friends", false)]
    [InlineData("Videos/Private", "Family", true)]
    [InlineData("Public", "Uploader", true)]
    [InlineData("Videos", "Uploader", false)]
    public async Task GetAccessAsync_FileDirectoryAndRole_LoadsTheRoles(string fileDirectoryPath, string role, bool expected)
    {
        FileDirectoryAccess access = await GetAccessAsync(role);

        Assert.Equal(expected, access.CanOpen(fileDirectoryPath));
    }

    [Fact]
    public async Task GetCategoryPathsAsync_FileDirectoriesOnTwoLevels_ReturnsTheFirstLevel()
    {
        await using AsyncServiceScope scope = database.NewScope();

        List<string> paths = await Service(scope).GetCategoryPathsAsync();

        Assert.Equal(["Public", "Videos"], paths.Order(StringComparer.Ordinal));
    }

    private async Task<FileDirectoryAccess> GetAccessAsync(string role)
    {
        await using AsyncServiceScope scope = database.NewScope();
        return await Service(scope).GetAccessAsync(new LoggedInAccount { AccountId = 1, UserName = "kecske", Roles = [role] });
    }

    private static IFileDirectoryService Service(AsyncServiceScope scope)
    {
        return scope.ServiceProvider.GetRequiredService<IFileDirectoryService>();
    }
}
