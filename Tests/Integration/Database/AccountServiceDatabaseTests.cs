using DatabaseORM.Communication.Exceptions;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Context;
using DatabaseORM.Enums;
using DatabaseORM.Interface.Service;
using DatabaseORM.Model;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Tests.Common.Tools;

namespace Tests.Integration.Database;

// AccountService on SQL Server: the case-insensitive user names, the roles loaded with an Include and replaced, the order
// and the UTC dates
[Collection(MapsterGlobalSettingsCollection.Name)]
public sealed class AccountServiceDatabaseTests(LocalDatabase database) : IClassFixture<LocalDatabase>, IAsyncLifetime
{
    private const string Password = "correct horse";

    public async ValueTask InitializeAsync()
    {
        await database.ResetAsync();
    }

    public ValueTask DisposeAsync()
    {
        return ValueTask.CompletedTask;
    }

    // The column's collation is case-insensitive, so "Kecske" and "kecske" are the same user
    [Fact]
    public async Task RegisterAsync_NameDifferingOnlyInCase_IsTaken()
    {
        _ = await RegisterAsync("Kecske");

        await using AsyncServiceScope scope = database.NewScope();
        _ = await Assert.ThrowsAsync<ConflictException>(() => Service(scope).RegisterAsync("kecske", Password, null));
    }

    // The fake repository counts every navigation as loaded; here the roles come only through the Include
    [Fact]
    public async Task ValidateLoginAsync_ApprovedAccount_LoadsItsRoleNames()
    {
        _ = await RegisterAsync("kecske");
        await ApproveAsync("kecske", "Admin", "Uploader");

        await using AsyncServiceScope scope = database.NewScope();
        LoggedInAccount? account = await Service(scope).ValidateLoginAsync("kecske", Password);

        Assert.NotNull(account);
        string[] expectedRoles = ["Admin", "Uploader"];
        Assert.Equal(expectedRoles, account.Roles.Order(StringComparer.Ordinal));
    }

    [Fact]
    public async Task ValidateLoginAsync_NameInAnotherCase_LogsIn()
    {
        _ = await RegisterAsync("Kecske");
        await ApproveAsync("Kecske");

        await using AsyncServiceScope scope = database.NewScope();

        Assert.NotNull(await Service(scope).ValidateLoginAsync("KECSKE", Password));
    }

    [Fact]
    public async Task GetUsersAsync_SeveralAccounts_ReturnsTheWaitingOnesFirstEachByNameWithItsRoles()
    {
        _ = await RegisterAsync("zoli");
        _ = await RegisterAsync("anna");
        _ = await RegisterAsync("kecske");
        await ApproveAsync("anna", "Admin");

        await using AsyncServiceScope scope = database.NewScope();
        List<AccountResource> users = await Service(scope).GetUsersAsync();

        string?[] expectedNames = ["kecske", "zoli", "anna"];
        Assert.Equal(expectedNames, users.Select(user => user.UserName));
        Assert.Empty(users[0].Roles);
        Assert.Equal("Admin", Assert.Single(users[2].Roles));
    }

    // The fake repository has no join table: here a role is kept, one is taken and one is given
    [Fact]
    public async Task UpdateAccountAsync_OtherRoles_ReplacesTheRolesAndSavesTheStatus()
    {
        _ = await RegisterAsync("kecske");
        await ApproveAsync("kecske", "Family", "Friends");
        _ = await RegisterAsync("anna");
        await ApproveAsync("anna", "Admin");
        int accountId = await AccountIdOfAsync("kecske");
        int adminAccountId = await AccountIdOfAsync("anna");

        await using (AsyncServiceScope scope = database.NewScope())
        {
            await Service(scope).UpdateAccountAsync(adminAccountId, accountId, RegistrationStatusEnum.Rejected, ["Admin", "Friends"]);
        }

        await using AsyncServiceScope readScope = database.NewScope();
        List<AccountResource> users = await Service(readScope).GetUsersAsync();
        AccountResource changed = users.Single(user => user.AccountId == accountId);
        string[] expectedRoles = ["Admin", "Friends"];
        Assert.Equal(expectedRoles, changed.Roles.Order(StringComparer.Ordinal));
        Assert.Equal(RegistrationStatusEnum.Rejected, changed.RegistrationStatus);
        Assert.Equal("Admin", Assert.Single(users.Single(user => user.UserName == "anna").Roles));
    }

    // SQL Server's datetime comes back without a kind; the context marks it as UTC
    [Fact]
    public async Task Dates_ReadBack_AreUtc()
    {
        DateTime before = DateTime.UtcNow.AddSeconds(-1);
        _ = await RegisterAsync("kecske");
        await ApproveAsync("kecske");
        await using (AsyncServiceScope scope = database.NewScope())
        {
            await Service(scope).UpdateLastLoginAsync(await AccountIdOfAsync("kecske"));
        }

        await using AsyncServiceScope readScope = database.NewScope();
        AccountResource user = Assert.Single(await Service(readScope).GetUsersAsync());

        Assert.Equal(DateTimeKind.Utc, user.CreatedOnUtc.Kind);
        Assert.InRange(user.CreatedOnUtc, before, DateTime.UtcNow.AddSeconds(1));
        DateTime lastLogin = Assert.NotNull(user.LastLoginOnUtc);
        Assert.Equal(DateTimeKind.Utc, lastLogin.Kind);
    }

    private static IAccountService Service(AsyncServiceScope scope)
    {
        return scope.ServiceProvider.GetRequiredService<IAccountService>();
    }

    private async Task<string> RegisterAsync(string userName)
    {
        await using AsyncServiceScope scope = database.NewScope();
        return await Service(scope).RegisterAsync(userName, Password, null);
    }

    // Straight on the row, which also makes the roles that aren't there yet
    private async Task ApproveAsync(string userName, params string[] roleNames)
    {
        await using AsyncServiceScope scope = database.NewScope();
        KecskeDatabaseContext context = LocalDatabase.Context(scope);
        Account account = await context.Accounts.SingleAsync(account => account.UserName == userName, TestContext.Current.CancellationToken);
        account.RegistrationStatus = (byte) RegistrationStatusEnum.Approved;
        foreach (string roleName in roleNames)
        {
            Role role = await context.Roles.SingleOrDefaultAsync(role => role.Name == roleName, TestContext.Current.CancellationToken)
                ?? new Role { Name = roleName };
            account.Roles.Add(role);
        }

        _ = await context.SaveChangesAsync(TestContext.Current.CancellationToken);
    }

    private async Task<int> AccountIdOfAsync(string userName)
    {
        await using AsyncServiceScope scope = database.NewScope();
        return await LocalDatabase.Context(scope).Accounts
            .Where(account => account.UserName == userName)
            .Select(account => account.AccountId)
            .SingleAsync(TestContext.Current.CancellationToken);
    }
}
