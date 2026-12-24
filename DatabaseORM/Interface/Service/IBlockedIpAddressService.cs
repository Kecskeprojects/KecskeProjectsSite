using DatabaseORM.Communication.Resource;

namespace DatabaseORM.Interface.Service;

public interface IBlockedIpAddressService
{
    Task AddAsync(int accountId, string ipAddress, int? rejectedAccountId = null);
    Task<List<BlockedIpAddressResource>> GetIPAddressesAsync();
    Task RemoveAsync(string ipAddress);
}
