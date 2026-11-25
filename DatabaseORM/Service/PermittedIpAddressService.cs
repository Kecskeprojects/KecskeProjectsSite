using DatabaseORM.Model;
using DatabaseORM.Repository;

namespace DatabaseORM.Service;

public class PermittedIpAddressService(GenericRepository<PermittedIpAddress> repository) : GenericService<PermittedIpAddress>(repository)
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

    public async Task RemoveIPAddressesAsync(List<string> expiredIPs)
    {
        List<PermittedIpAddress> entriesToRemove = await repository.GetListAsync(entry => expiredIPs.Contains(entry.IpAddress));
        _ = await repository.RemoveAsync(entriesToRemove);
    }
}
