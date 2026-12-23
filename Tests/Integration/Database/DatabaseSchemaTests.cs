using DatabaseORM.Context;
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
    public async Task EveryTableWithATrigger_RowUpdated_SetsModifiedOnUtc()
    {
        int accountId = await AddAccountAsync();
        await database.AddAsync(
            new Role { Name = "Family", CreatedOnUtc = longAgoUtc, ModifiedOnUtc = longAgoUtc },
            new FileDirectory { Path = "Videos", CreatedOnUtc = longAgoUtc, ModifiedOnUtc = longAgoUtc },
            new PermittedIpAddress { AccountId = accountId, IpAddress = "1.2.3.4", ExpiresOnUtc = expiresOnUtc, CreatedOnUtc = longAgoUtc, ModifiedOnUtc = longAgoUtc });
        CancellationToken token = TestContext.Current.CancellationToken;
        DateTime beforeUpdateUtc = DateTime.UtcNow;

        await using (AsyncServiceScope scope = database.NewScope())
        {
            KecskeDatabaseContext context = LocalDatabase.Context(scope);
            (await context.Accounts.SingleAsync(token)).UserName = "anna";
            (await context.Roles.SingleAsync(token)).Name = "Relatives";
            (await context.FileDirectories.SingleAsync(token)).Path = "Family videos";
            (await context.PermittedIpAddresses.SingleAsync(token)).ExpiresOnUtc = expiresOnUtc.AddHours(1);
            _ = await context.SaveChangesAsync(token);
        }

        await using AsyncServiceScope readScope = database.NewScope();
        KecskeDatabaseContext saved = LocalDatabase.Context(readScope);
        DateTime[] modifiedOnUtc =
        [
            (await saved.Accounts.SingleAsync(token)).ModifiedOnUtc,
            (await saved.Roles.SingleAsync(token)).ModifiedOnUtc,
            (await saved.FileDirectories.SingleAsync(token)).ModifiedOnUtc,
            (await saved.PermittedIpAddresses.SingleAsync(token)).ModifiedOnUtc,
        ];
        // GETUTCDATE() reads this PC's clock, as DateTime.UtcNow does; datetime rounds to 1/300 of a second, hence the slack
        Assert.All(modifiedOnUtc, date => Assert.InRange(date, beforeUpdateUtc.AddSeconds(-1), DateTime.UtcNow.AddSeconds(1)));
    }

    private async Task<int> AddAccountAsync()
    {
        Account account = new() { UserName = "kecske", Password = [1], SecretKey = [2], CreatedOnUtc = longAgoUtc, ModifiedOnUtc = longAgoUtc };
        await database.AddAsync(account);
        return account.AccountId;
    }
}
