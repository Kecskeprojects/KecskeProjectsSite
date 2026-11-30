using DatabaseORM.Interface.Repository;
using DatabaseORM.Model;
using DatabaseORM.Service;
using NSubstitute;
using Tests.Mocks.Database;

namespace Tests.Unit.DatabaseORM.Service;

// The service takes the time from its caller (FirewallApiService), so the tests pass fixed times
public class PermittedIpAddressServiceTests
{
    private static readonly DateTime nowUtc = new(2026, 11, 26, 12, 0, 0, DateTimeKind.Utc);

    private readonly IGenericRepository<PermittedIpAddress> repository = Substitute.For<IGenericRepository<PermittedIpAddress>>();
    private readonly List<PermittedIpAddress> entries;
    private readonly PermittedIpAddressService service;

    public PermittedIpAddressServiceTests()
    {
        entries = repository.HasRows();
        service = new PermittedIpAddressService(repository);
    }

    #region AddAsync
    [Fact]
    public async Task AddAsync_NewAddress_AddsAnEntryWithTheExpiry()
    {
        await service.AddAsync(3, "1.2.3.4", nowUtc.AddMinutes(60));

        PermittedIpAddress entry = Assert.Single(entries);
        Assert.Equal(3, entry.AccountId);
        Assert.Equal("1.2.3.4", entry.IpAddress);
        Assert.Equal(nowUtc.AddMinutes(60), entry.ExpiresOnUtc);
    }

    [Fact]
    public async Task AddAsync_AddressAlreadyPermitted_MovesItsExpiryInsteadOfAddingAnother()
    {
        PermittedIpAddress existing = NewEntry(5, "1.2.3.4", nowUtc.AddMinutes(10));
        entries.Add(existing);

        await service.AddAsync(3, "1.2.3.4", nowUtc.AddMinutes(60));

        Assert.Same(existing, Assert.Single(entries));
        Assert.Equal(nowUtc.AddMinutes(60), existing.ExpiresOnUtc);
        _ = repository.Received(1).UpdateAsync(existing, Arg.Any<bool>());
    }
    #endregion

    #region GetExpiredIPAddressesAsync
    [Fact]
    public async Task GetExpiredIPAddressesAsync_MixedEntries_ReturnsTheOnesExpiredAtOrBeforeTheGivenTime()
    {
        entries.Add(NewEntry(1, "1.1.1.1", nowUtc.AddMinutes(-1)));
        entries.Add(NewEntry(2, "2.2.2.2", nowUtc));
        entries.Add(NewEntry(3, "3.3.3.3", nowUtc.AddMinutes(1)));

        List<string> expired = await service.GetExpiredIPAddressesAsync(nowUtc);

        string[] expectedAddresses = ["1.1.1.1", "2.2.2.2"];
        Assert.Equal(expectedAddresses, expired);
    }
    #endregion

    #region RemoveExpiredIPAddressesAsync
    [Fact]
    public async Task RemoveExpiredIPAddressesAsync_ListedAndStillExpired_RemovesOnlyThose()
    {
        entries.Add(NewEntry(1, "1.1.1.1", nowUtc.AddMinutes(-5)));
        entries.Add(NewEntry(2, "2.2.2.2", nowUtc.AddMinutes(-5)));

        await service.RemoveExpiredIPAddressesAsync(["1.1.1.1"], nowUtc);

        Assert.Equal("2.2.2.2", Assert.Single(entries).IpAddress);
    }

    // The firewall watcher read the address as expired, then it was whitelisted again before the watcher deleted it
    [Fact]
    public async Task RemoveExpiredIPAddressesAsync_WhitelistedAgainSinceItWasRead_KeepsIt()
    {
        entries.Add(NewEntry(1, "1.1.1.1", nowUtc.AddMinutes(60)));

        await service.RemoveExpiredIPAddressesAsync(["1.1.1.1"], nowUtc);

        _ = Assert.Single(entries);
    }
    #endregion

    private static PermittedIpAddress NewEntry(int id, string ipAddress, DateTime expiresOnUtc)
    {
        return new PermittedIpAddress { PermittedIpAddressId = id, AccountId = 1, IpAddress = ipAddress, ExpiresOnUtc = expiresOnUtc };
    }
}
