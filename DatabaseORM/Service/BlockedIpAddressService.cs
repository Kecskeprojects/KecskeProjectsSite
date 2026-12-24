using DatabaseORM.Communication.Resource;
using DatabaseORM.Interface.Repository;
using DatabaseORM.Interface.Service;
using DatabaseORM.Model;

namespace DatabaseORM.Service;

internal sealed class BlockedIpAddressService(IGenericRepository<BlockedIpAddress> repository) : GenericService<BlockedIpAddress>(repository), IBlockedIpAddressService
{
    // An address that is already blocked keeps its entry
    public async Task AddAsync(int accountId, string ipAddress, int? rejectedAccountId = null)
    {
        if (await repository.ExistsAsync(entry => entry.IpAddress == ipAddress))
        {
            return;
        }

        _ = await repository.AddAsync(new BlockedIpAddress
        {
            IpAddress = ipAddress,
            BlockedByAccountId = accountId,
            RejectedAccountId = rejectedAccountId,
        });
    }

    // The newest comes first
    public async Task<List<BlockedIpAddressResource>> GetIPAddressesAsync()
    {
        List<BlockedIpAddress> entries = await repository.GetListAsync(
            orderBy: entry => entry.CreatedOnUtc,
            ascending: false,
            includes: [entry => entry.BlockedByAccount, entry => entry.RejectedAccount!]);

        return MapList<BlockedIpAddress, BlockedIpAddressResource>(entries);
    }

    public async Task RemoveAsync(string ipAddress)
    {
        _ = await repository.RemoveAsync(entry => entry.IpAddress == ipAddress);
    }
}
