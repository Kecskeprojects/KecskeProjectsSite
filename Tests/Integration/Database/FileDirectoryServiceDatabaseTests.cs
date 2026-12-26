using DatabaseORM.Communication.Exceptions;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Interface.Service;
using DatabaseORM.Model;
using Microsoft.Extensions.DependencyInjection;
using Tests.Common.Tools;

namespace Tests.Integration.Database;

// FileDirectoryService on SQL Server: the rows are read, saved and removed with their roles, through the join table
[Collection(MapsterGlobalSettingsCollection.Name)]
public sealed class FileDirectoryServiceDatabaseTests(LocalDatabase database) : DatabaseTestBase(database)
{
    protected override async Task AddRowsAsync()
    {
        Role friends = new() { Name = "Friends" };
        Role family = new() { Name = "Family" };
        FileDirectory videos = new() { Path = "Videos" };
        videos.Roles.Add(friends);
        videos.Roles.Add(family);
        FileDirectory restricted = new() { Path = "Videos/Private" };
        restricted.Roles.Add(family);
        await Database.AddAsync(videos, restricted, new FileDirectory { Path = "Public" });
    }

    [Fact]
    public async Task GetFileDirectoryRowsAsync_RowsWithRoles_LoadsTheirRoles()
    {
        Assert.Equal([("Public", ""), ("Videos", "Family, Friends"), ("Videos/Private", "Family")], await RowsAsync());
    }

    [Fact]
    public async Task SaveFileDirectoryRowAsync_PathWithoutARow_AddsItWithItsRoles()
    {
        await SaveAsync("Music", "Family", "Friends");

        Assert.Equal([("Music", "Family, Friends"), ("Public", ""), ("Videos", "Family, Friends"), ("Videos/Private", "Family")], await RowsAsync());
    }

    // The case doesn't matter, as in the check of the access
    [Fact]
    public async Task SaveFileDirectoryRowAsync_PathWithARow_ReplacesItsRoles()
    {
        await SaveAsync("videos", "Friends");
        await SaveAsync("Videos/Private");

        Assert.Equal([("Public", ""), ("Videos", "Friends"), ("Videos/Private", "")], await RowsAsync());
    }

    // Without the unknown one the row would have no roles, and let every account in
    [Fact]
    public async Task SaveFileDirectoryRowAsync_UnknownRole_ThrowsAndChangesNothing()
    {
        _ = await Assert.ThrowsAsync<NotFoundException>(() => SaveAsync("Videos/Private", "Renamed"));

        Assert.Equal([("Public", ""), ("Videos", "Family, Friends"), ("Videos/Private", "Family")], await RowsAsync());
    }

    [Fact]
    public async Task RemoveFileDirectoryRowAsync_RowWithRoles_RemovesOnlyIt()
    {
        await using (AsyncServiceScope scope = Database.NewScope())
        {
            await GetService<IFileDirectoryService>(scope).RemoveFileDirectoryRowAsync("Videos");
        }

        Assert.Equal([("Public", ""), ("Videos/Private", "Family")], await RowsAsync());
    }

    [Fact]
    public async Task RemoveFileDirectoryRowAsync_PathWithoutARow_ThrowsNotFound()
    {
        await using AsyncServiceScope scope = Database.NewScope();

        _ = await Assert.ThrowsAsync<NotFoundException>(() => GetService<IFileDirectoryService>(scope).RemoveFileDirectoryRowAsync("Music"));
    }

    // SQL Server takes the two names for the same, but on the drive they are two file directories
    [Fact]
    public async Task RemoveFileDirectoryRowAsync_AnotherNameSqlServerTakesForTheSame_ThrowsNotFound()
    {
        await SaveAsync("Straße");
        await using AsyncServiceScope scope = Database.NewScope();

        _ = await Assert.ThrowsAsync<NotFoundException>(() => GetService<IFileDirectoryService>(scope).RemoveFileDirectoryRowAsync("Strasse"));
    }

    // In a scope of its own, as a request has, so nothing is remembered from the last one
    private async Task SaveAsync(string path, params string[] roleNames)
    {
        await using AsyncServiceScope scope = Database.NewScope();
        await GetService<IFileDirectoryService>(scope).SaveFileDirectoryRowAsync(path, roleNames.ToList());
    }

    private async Task<List<(string Path, string Roles)>> RowsAsync()
    {
        await using AsyncServiceScope scope = Database.NewScope();
        List<FileDirectoryResource> rows = await GetService<IFileDirectoryService>(scope).GetFileDirectoryRowsAsync();

        return rows
            .Select(row => (row.Path, string.Join(", ", row.Roles.Order(StringComparer.Ordinal))))
            .OrderBy(row => row.Path, StringComparer.Ordinal)
            .ToList();
    }
}
