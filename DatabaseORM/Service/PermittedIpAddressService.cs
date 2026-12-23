using DatabaseORM.Interface.Repository;
using DatabaseORM.Interface.Service;
using DatabaseORM.Model;

namespace DatabaseORM.Service;

internal sealed class PermittedIpAddressService(IGenericRepository<PermittedIpAddress> repository) : GenericService<PermittedIpAddress>(repository), IPermittedIpAddressService
{
    // Moves the expiry if the address is already permitted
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

    public async Task<List<string>> GetExpiredIPAddressesAsync(DateTime nowUtc)
    {
        List<PermittedIpAddress> expiredEntries = await repository.GetListAsync(entry => entry.ExpiresOnUtc <= nowUtc);
        return expiredEntries.Select(entry => entry.IpAddress).ToList();
    }

    public async Task RemoveIPAddressesAsync(List<string> ipAddresses)
    {
        List<PermittedIpAddress> entriesToRemove = await repository.GetListAsync(entry => ipAddresses.Contains(entry.IpAddress));
        _ = await repository.RemoveAsync(entriesToRemove);
    }
}
