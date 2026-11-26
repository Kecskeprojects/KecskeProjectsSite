using DatabaseORM.Interface.Repository;
using DatabaseORM.Model;

namespace DatabaseORM.Service;

public class PermittedIpAddressService(IGenericRepository<PermittedIpAddress> repository) : GenericService<PermittedIpAddress>(repository)
{
    /// <summary>
    /// Permits the IP address until the given time, or moves its expiry to that time if it is already permitted.
    /// </summary>
    public async Task AddAsync(int accountId, string ipAddress, DateTime expiresOnUtc)
    {
        PermittedIpAddress? entry = await repository.FirstOrDefaultAsync(entry => entry.IpAddress == ipAddress);

        entry ??= new()
        {
            IpAddress = ipAddress,
            AccountId = accountId,
        };

        entry.ExpiresOnUtc = expiresOnUtc;

        _ = entry.PermittedIpAddressId > 0
            ? await repository.UpdateAsync(entry)
            : await repository.AddAsync(entry);
    }

    /// <summary>
    /// The IP addresses whose expiry is at or before the given time.
    /// </summary>
    public async Task<List<string>> GetExpiredIPAddressesAsync(DateTime nowUtc)
    {
        List<PermittedIpAddress> expiredEntries = await repository.GetListAsync(entry => entry.ExpiresOnUtc <= nowUtc);
        return expiredEntries.Select(entry => entry.IpAddress).ToList();
    }

    /// <summary>
    /// Deletes the entries of the given addresses that are still expired at the given time. An address whitelisted again
    /// since it was read as expired keeps its new entry.
    /// </summary>
    public async Task RemoveExpiredIPAddressesAsync(List<string> ipAddresses, DateTime nowUtc)
    {
        List<PermittedIpAddress> entriesToRemove =
            await repository.GetListAsync(entry => ipAddresses.Contains(entry.IpAddress) && entry.ExpiresOnUtc <= nowUtc);
        _ = await repository.RemoveAsync(entriesToRemove);
    }
}
