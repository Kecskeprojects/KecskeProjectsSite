using DatabaseORM.Communication.Resource;
using DatabaseORM.Interface.Service;
using DatabaseORM.Model;
using Microsoft.Extensions.DependencyInjection;
using Tests.Common.Tools;

namespace Tests.Integration.Database;

// BlockedIpAddressService on SQL Server, where both of an entry's accounts are read with it
[Collection(MapsterGlobalSettingsCollection.Name)]
public sealed class BlockedIpAddressServiceDatabaseTests(LocalDatabase database) : DatabaseTestBase(database)
{
    private static readonly DateTime nowUtc = new(2026, 12, 24, 12, 0, 0, DateTimeKind.Utc);

    private readonly Account admin = new() { UserName = "kecske", Password = [1], SecretKey = [2] };
    private readonly Account rejected = new() { UserName = "spam-bot", Password = [1], SecretKey = [2] };

    protected override Task AddRowsAsync()
    {
        return Database.AddAsync(admin, rejected);
    }

    [Fact]
    public async Task AddAsync_WithARejectedAccount_NamesBothAccountsAndTheTime()
    {
        await using (AsyncServiceScope scope = Database.NewScope())
        {
            await GetService<IBlockedIpAddressService>(scope).AddAsync(admin.AccountId, "1.2.3.4", rejected.AccountId);
        }

        BlockedIpAddressResource entry = Assert.Single(await EntriesAsync());
        Assert.Equal(("1.2.3.4", "kecske"), (entry.IpAddress, entry.UserName));
        Assert.Equal((rejected.AccountId, "spam-bot"), (entry.RejectedAccountId, entry.RejectedUserName));
        Assert.Equal(DateTimeKind.Utc, entry.CreatedOnUtc.Kind);
        Assert.NotEqual(default, entry.CreatedOnUtc);
    }

    [Fact]
    public async Task AddAsync_AddressAlreadyBlocked_KeepsItsEntry()
    {
        await AddEntriesAsync(("1.2.3.4", nowUtc));

        await using (AsyncServiceScope scope = Database.NewScope())
        {
            await GetService<IBlockedIpAddressService>(scope).AddAsync(admin.AccountId, "1.2.3.4", rejected.AccountId);
        }

        BlockedIpAddressResource entry = Assert.Single(await EntriesAsync());
        Assert.Equal(nowUtc, entry.CreatedOnUtc);
        Assert.Null(entry.RejectedAccountId);
    }

    [Fact]
    public async Task GetIPAddressesAsync_BlockedByHand_GivesTheNewestFirstWithoutARejectedAccount()
    {
        await AddEntriesAsync(("1.1.1.1", nowUtc), ("2.2.2.2", nowUtc.AddMinutes(10)), ("3.3.3.3", nowUtc.AddMinutes(-10)));

        List<BlockedIpAddressResource> entries = await EntriesAsync();

        string[] expectedAddresses = ["2.2.2.2", "1.1.1.1", "3.3.3.3"];
        Assert.Equal(expectedAddresses, entries.Select(entry => entry.IpAddress));
        Assert.All(entries, entry => Assert.Null(entry.RejectedUserName));
    }

    [Fact]
    public async Task RemoveAsync_OneOfTheAddresses_KeepsTheOthers()
    {
        await AddEntriesAsync(("1.1.1.1", nowUtc), ("2.2.2.2", nowUtc));

        await using (AsyncServiceScope scope = Database.NewScope())
        {
            await GetService<IBlockedIpAddressService>(scope).RemoveAsync("1.1.1.1");
        }

        Assert.Equal("2.2.2.2", Assert.Single(await EntriesAsync()).IpAddress);
    }

    private async Task AddEntriesAsync(params (string IpAddress, DateTime CreatedOnUtc)[] entries)
    {
        await Database.AddAsync(entries
            .Select(entry => (object) new BlockedIpAddress { BlockedByAccountId = admin.AccountId, IpAddress = entry.IpAddress, CreatedOnUtc = entry.CreatedOnUtc })
            .ToArray());
    }

    private async Task<List<BlockedIpAddressResource>> EntriesAsync()
    {
        await using AsyncServiceScope scope = Database.NewScope();
        return await GetService<IBlockedIpAddressService>(scope).GetIPAddressesAsync();
    }
}
