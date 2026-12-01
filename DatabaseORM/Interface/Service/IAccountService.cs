using DatabaseORM.Communication.Resource;

namespace DatabaseORM.Interface.Service;

public interface IAccountService
{
    Task<LoggedInAccount?> ValidateLoginAsync(string username, string password);
    Task<string> RegisterAsync(string username, string password);
    Task UpdateLastLoginAsync(int accountId);
    Task<string> GenerateNewSecretKeyAsync(int accountId);
    Task ResetPasswordAsync(string username, string secretKey, string newPassword);
    Task<List<AccountResource>> GetUsersAsync();
}
