using DatabaseORM.Communication.Resource;
using DatabaseORM.Interface.Service;
using DatabaseORM.Model;
using Microsoft.Extensions.DependencyInjection;
using Tests.Common.Tools;

namespace Tests.Integration.Database;

// FileDirectoryService on SQL Server: the access check (roles.Any with the account's role list, or no roles) translated to SQL
[Collection(MapsterGlobalSettingsCollection.Name)]
public sealed class FileDirectoryServiceDatabaseTests(LocalDatabase database) : IClassFixture<LocalDatabase>, IAsyncLifetime
{
    public async ValueTask InitializeAsync()
    {
        await database.ResetAsync();

        Role admin = new() { Name = "Admin" };
        Role family = new() { Name = "Family" };
        FileDirectory videos = new() { RelativePath = "Videos", DisplayName = "Videos" };
        videos.Roles.Add(admin);
        videos.Roles.Add(family);
        FileDirectory music = new() { RelativePath = "Music", DisplayName = "Music" };
        music.Roles.Add(family);
        await database.AddAsync(videos, music, new FileDirectory { RelativePath = "Public", DisplayName = "Public" });
    }

    public ValueTask DisposeAsync()
    {
        return ValueTask.CompletedTask;
    }

    [Theory]
    [InlineData("Videos", "Admin", true)]
    [InlineData("Music", "Admin", false)]
    [InlineData("Public", "Admin", true)]
    [InlineData("Missing", "Admin", false)]
    // The collation is case-insensitive, for the category and the role names
    [InlineData("videos", "admin", true)]
    public async Task AccountHasAccessToDirectoryAsync_RoleAndCategory_NeedsOneOfItsRolesOrNone(string category, string role, bool expected)
    {
        await using AsyncServiceScope scope = database.NewScope();

        Assert.Equal(expected, await Service(scope).AccountHasAccessToDirectoryAsync(AccountWith(role), category));
    }

    [Fact]
    public async Task AccountHasAccessToDirectoryAsync_AccountWithoutRoles_GetsOnlyTheOpenCategory()
    {
        await using AsyncServiceScope scope = database.NewScope();
        IFileDirectoryService service = Service(scope);

        Assert.False(await service.AccountHasAccessToDirectoryAsync(AccountWith(), "Videos"));
        Assert.True(await service.AccountHasAccessToDirectoryAsync(AccountWith(), "Public"));
    }

    [Fact]
    public async Task GetAccountAccessibleDirectoriesAsync_AccountWithARole_ReturnsItsCategoriesAndTheOpenOne()
    {
        await using AsyncServiceScope scope = database.NewScope();

        List<FileDirectoryResource> categories = await Service(scope).GetAccountAccessibleDirectoriesAsync(AccountWith("Family"));

        string?[] expectedPaths = ["Music", "Public", "Videos"];
        Assert.Equal(expectedPaths, categories.Select(category => category.RelativePath).Order(StringComparer.Ordinal));
    }

    private static IFileDirectoryService Service(AsyncServiceScope scope)
    {
        return scope.ServiceProvider.GetRequiredService<IFileDirectoryService>();
    }

    private static LoggedInAccount AccountWith(params string[] roles)
    {
        return new LoggedInAccount { AccountId = 1, UserName = "kecske", Roles = roles.ToList() };
    }
}
