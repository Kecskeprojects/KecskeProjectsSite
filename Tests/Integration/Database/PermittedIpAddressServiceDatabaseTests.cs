using DatabaseORM.Communication.Resource;
using DatabaseORM.Interface.Service;
using DatabaseORM.Model;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Tests.Common.Tools;

namespace Tests.Integration.Database;

// PermittedIpAddressService on SQL Server: the expiry comparisons and the address list (Contains) translated to SQL. Times
// are whole seconds, because SQL Server's datetime rounds to 1/300 of a second
[Collection(MapsterGlobalSettingsCollection.Name)]
public sealed class PermittedIpAddressServiceDatabaseTests(LocalDatabase database) : IClassFixture<LocalDatabase>, IAsyncLifetime
{
    private static readonly DateTime nowUtc = new(2026, 11, 27, 12, 0, 0, DateTimeKind.Utc);

    private int accountId;

    public async ValueTask InitializeAsync()
    {
        await database.ResetAsync();

        Account account = new() { UserName = "kecske", Password = [1], SecretKey = [2] };
        await database.AddAsync(account);
        accountId = account.AccountId;
    }

    public ValueTask DisposeAsync()
    {
        return ValueTask.CompletedTask;
    }

    [Fact]
    public async Task AddAsync_SameAddressTwice_KeepsOneRowWithTheLaterExpiry()
    {
        await using (AsyncServiceScope scope = database.NewScope())
        {
            await Service(scope).AddAsync(accountId, "1.2.3.4", nowUtc.AddMinutes(10));
        }

        await using (AsyncServiceScope scope = database.NewScope())
        {
            await Service(scope).AddAsync(accountId, "1.2.3.4", nowUtc.AddMinutes(60));
        }

        PermittedIpAddress entry = Assert.Single(await RowsAsync());
        Assert.Equal(accountId, entry.AccountId);
        Assert.Equal(nowUtc.AddMinutes(60), entry.ExpiresOnUtc);
        Assert.Equal(DateTimeKind.Utc, entry.ExpiresOnUtc.Kind);
    }

    [Fact]
    public async Task GetIPAddressesAsync_SeveralEntries_GivesTheNextToExpireFirstWithTheAccountsName()
    {
        await AddEntriesAsync(("1.1.1.1", nowUtc.AddMinutes(60)), ("2.2.2.2", nowUtc.AddMinutes(-1)), ("3.3.3.3", nowUtc.AddMinutes(10)));

        await using AsyncServiceScope scope = database.NewScope();
        List<PermittedIpAddressResource> entries = await Service(scope).GetIPAddressesAsync();

        string[] expectedAddresses = ["2.2.2.2", "3.3.3.3", "1.1.1.1"];
        Assert.Equal(expectedAddresses, entries.Select(entry => entry.IpAddress));
        Assert.All(entries, entry => Assert.Equal("kecske", entry.UserName));
        Assert.Equal(DateTimeKind.Utc, entries[0].ExpiresOnUtc.Kind);
    }

    [Fact]
    public async Task GetExpiredIPAddressesAsync_MixedEntries_ReturnsTheOnesExpiredAtOrBeforeTheTime()
    {
        await AddEntriesAsync(("1.1.1.1", nowUtc.AddMinutes(-1)), ("2.2.2.2", nowUtc), ("3.3.3.3", nowUtc.AddMinutes(1)));

        await using AsyncServiceScope scope = database.NewScope();
        List<string> expired = await Service(scope).GetExpiredIPAddressesAsync(nowUtc);

        string[] expectedAddresses = ["1.1.1.1", "2.2.2.2"];
        Assert.Equal(expectedAddresses, expired.Order(StringComparer.Ordinal));
    }

    // The address list becomes a parameter that SQL Server reads as a table
    [Fact]
    public async Task RemoveIPAddressesAsync_ListedAddresses_RemovesOnlyThose()
    {
        await AddEntriesAsync(("1.1.1.1", nowUtc.AddMinutes(-5)), ("2.2.2.2", nowUtc.AddMinutes(60)), ("3.3.3.3", nowUtc.AddMinutes(-5)));

        await using (AsyncServiceScope scope = database.NewScope())
        {
            await Service(scope).RemoveIPAddressesAsync(["1.1.1.1", "2.2.2.2"]);
        }

        Assert.Equal("3.3.3.3", Assert.Single(await RowsAsync()).IpAddress);
    }

    private static IPermittedIpAddressService Service(AsyncServiceScope scope)
    {
        return scope.ServiceProvider.GetRequiredService<IPermittedIpAddressService>();
    }

    private async Task AddEntriesAsync(params (string IpAddress, DateTime ExpiresOnUtc)[] entries)
    {
        await database.AddAsync(entries
            .Select(entry => (object) new PermittedIpAddress { AccountId = accountId, IpAddress = entry.IpAddress, ExpiresOnUtc = entry.ExpiresOnUtc })
            .ToArray());
    }

    private async Task<List<PermittedIpAddress>> RowsAsync()
    {
        await using AsyncServiceScope scope = database.NewScope();
        return await LocalDatabase.Context(scope).PermittedIpAddresses.AsNoTracking().ToListAsync(TestContext.Current.CancellationToken);
    }
}
