namespace DatabaseORM.Interface.Service;

public interface IPermittedIpAddressService
{
    Task AddAsync(int accountId, string ipAddress, DateTime expiresOnUtc);
    Task<List<string>> GetExpiredIPAddressesAsync(DateTime nowUtc);
    Task RemoveExpiredIPAddressesAsync(List<string> ipAddresses, DateTime nowUtc);
}
