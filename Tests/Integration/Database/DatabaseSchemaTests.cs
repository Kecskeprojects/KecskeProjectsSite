using DatabaseORM.Context;
using DatabaseORM.Interface.Service;
using DatabaseORM.Model;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Tests.Common.Tools;

namespace Tests.Integration.Database;

// What the schema itself enforces, under the services: the one row per address, and the triggers that keep ModifiedOnUtc
// up to date. The triggers come from the SSDT scripts, so these also prove that EF can save to tables that have triggers:
// without the model's HasTrigger, EF writes UPDATE statements with an OUTPUT clause, which SQL Server rejects there
[Collection(MapsterGlobalSettingsCollection.Name)]
public sealed class DatabaseSchemaTests(LocalDatabase database) : IClassFixture<LocalDatabase>, IAsyncLifetime
{
    // Saved as the rows' ModifiedOnUtc; a later value can only come from a trigger, since no update here sets it
    private static readonly DateTime longAgoUtc = new(2020, 1, 1, 0, 0, 0, DateTimeKind.Utc);
    private static readonly DateTime expiresOnUtc = new(2026, 11, 27, 12, 0, 0, DateTimeKind.Utc);

    public async ValueTask InitializeAsync()
    {
        await database.ResetAsync();
    }

    public ValueTask DisposeAsync()
    {
        return ValueTask.CompletedTask;
    }

    // The service renews an existing address, but two processes whitelisting the same new address at once would both
    // insert it; the database stops the second
    [Fact]
    public async Task PermittedIpAddress_SecondRowWithTheSameAddress_IsRejected()
    {
        int accountId = await AddAccountAsync();
        await database.AddAsync(new PermittedIpAddress { AccountId = accountId, IpAddress = "1.2.3.4", ExpiresOnUtc = expiresOnUtc });

        DbUpdateException exception = await Assert.ThrowsAsync<DbUpdateException>(() =>
            database.AddAsync(new PermittedIpAddress { AccountId = accountId, IpAddress = "1.2.3.4", ExpiresOnUtc = expiresOnUtc.AddHours(1) }));

        // A unique index here (error 2601), a unique constraint in the published database (2627); both name it
        SqlException sqlException = Assert.IsType<SqlException>(exception.InnerException);
        Assert.Contains("UQ_PermittedIpAddress_IpAddress", sqlException.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task AccountUpdated_LastLoginSaved_SetsModifiedOnUtc()
    {
        int accountId = await AddAccountAsync();
        DateTime beforeUpdateUtc = DateTime.UtcNow;

        await using (AsyncServiceScope scope = database.NewScope())
        {
            await scope.ServiceProvider.GetRequiredService<IAccountService>().UpdateLastLoginAsync(accountId);
        }

        AssertSetSince(beforeUpdateUtc, await ModifiedOnUtcAsync<Account>(accountId));
    }

    [Fact]
    public async Task PermittedIpAddressUpdated_AddressRenewed_SetsModifiedOnUtc()
    {
        int accountId = await AddAccountAsync();
        PermittedIpAddress entry = new() { AccountId = accountId, IpAddress = "1.2.3.4", ExpiresOnUtc = expiresOnUtc, CreatedOnUtc = longAgoUtc, ModifiedOnUtc = longAgoUtc };
        await database.AddAsync(entry);
        DateTime beforeUpdateUtc = DateTime.UtcNow;

        await using (AsyncServiceScope scope = database.NewScope())
        {
            await scope.ServiceProvider.GetRequiredService<IPermittedIpAddressService>().AddAsync(accountId, "1.2.3.4", expiresOnUtc.AddHours(1));
        }

        AssertSetSince(beforeUpdateUtc, await ModifiedOnUtcAsync<PermittedIpAddress>(entry.PermittedIpAddressId));
    }

    [Fact]
    public async Task RoleUpdated_NameChanged_SetsModifiedOnUtc()
    {
        Role role = new() { Name = "Family", CreatedOnUtc = longAgoUtc, ModifiedOnUtc = longAgoUtc };
        await database.AddAsync(role);
        DateTime beforeUpdateUtc = DateTime.UtcNow;

        await UpdateAsync<Role>(role.RoleId, row => row.Name = "Relatives");

        AssertSetSince(beforeUpdateUtc, await ModifiedOnUtcAsync<Role>(role.RoleId));
    }

    [Fact]
    public async Task FileDirectoryUpdated_DisplayNameChanged_SetsModifiedOnUtc()
    {
        FileDirectory directory = new() { RelativePath = "Videos", DisplayName = "Videos", CreatedOnUtc = longAgoUtc, ModifiedOnUtc = longAgoUtc };
        await database.AddAsync(directory);
        DateTime beforeUpdateUtc = DateTime.UtcNow;

        await UpdateAsync<FileDirectory>(directory.FileDirectoryId, row => row.DisplayName = "Family videos");

        AssertSetSince(beforeUpdateUtc, await ModifiedOnUtcAsync<FileDirectory>(directory.FileDirectoryId));
    }

    // GETUTCDATE() reads this PC's clock, as DateTime.UtcNow does; datetime rounds to 1/300 of a second, hence the slack
    private static void AssertSetSince(DateTime beforeUpdateUtc, DateTime modifiedOnUtc)
    {
        Assert.InRange(modifiedOnUtc, beforeUpdateUtc.AddSeconds(-1), DateTime.UtcNow.AddSeconds(1));
    }

    private async Task<int> AddAccountAsync()
    {
        Account account = new() { UserName = "kecske", Password = [1], SecretKey = [2], CreatedOnUtc = longAgoUtc, ModifiedOnUtc = longAgoUtc };
        await database.AddAsync(account);
        return account.AccountId;
    }

    private async Task UpdateAsync<TEntity>(int id, Action<TEntity> change) where TEntity : class
    {
        await using AsyncServiceScope scope = database.NewScope();
        KecskeDatabaseContext context = LocalDatabase.Context(scope);
        change((await context.FindAsync<TEntity>([id], TestContext.Current.CancellationToken))!);
        _ = await context.SaveChangesAsync(TestContext.Current.CancellationToken);
    }

    private async Task<DateTime> ModifiedOnUtcAsync<TEntity>(int id) where TEntity : class
    {
        await using AsyncServiceScope scope = database.NewScope();
        KecskeDatabaseContext context = LocalDatabase.Context(scope);
        TEntity row = (await context.FindAsync<TEntity>([id], TestContext.Current.CancellationToken))!;
        return context.Entry(row).Property<DateTime>(nameof(Account.ModifiedOnUtc)).CurrentValue;
    }
}
