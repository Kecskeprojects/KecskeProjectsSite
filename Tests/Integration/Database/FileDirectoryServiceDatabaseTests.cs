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

    [Fact]
    public async Task GetFileDirectoryRowsAsync_RowsWithRoles_LoadsTheirRoles()
    {
        await using AsyncServiceScope scope = database.NewScope();

        List<FileDirectoryResource> rows = await Service(scope).GetFileDirectoryRowsAsync();

        Assert.Equal(
            [("Public", ""), ("Videos", "Family, Friends"), ("Videos/Private", "Family")],
            rows.Select(row => (row.Path, string.Join(", ", row.Roles.Order(StringComparer.Ordinal)))).OrderBy(row => row.Path, StringComparer.Ordinal));
    }

    private static IFileDirectoryService Service(AsyncServiceScope scope)
    {
        return scope.ServiceProvider.GetRequiredService<IFileDirectoryService>();
    }
}
