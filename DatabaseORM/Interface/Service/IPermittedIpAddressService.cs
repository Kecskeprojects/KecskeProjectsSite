using DatabaseORM.Communication.Resource;

namespace DatabaseORM.Interface.Service;

public interface IPermittedIpAddressService
{
    Task AddAsync(int accountId, string ipAddress, DateTime expiresOnUtc);
    Task<List<PermittedIpAddressResource>> GetIPAddressesAsync();
    Task<List<string>> GetExpiredIPAddressesAsync(DateTime nowUtc);
    Task RemoveIPAddressesAsync(List<string> ipAddresses);
}
