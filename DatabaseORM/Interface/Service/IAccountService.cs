using DatabaseORM.Communication.Resource;
using DatabaseORM.Enums;

namespace DatabaseORM.Interface.Service;

public interface IAccountService
{
    Task<LoggedInAccount?> ValidateLoginAsync(string username, string password);
    Task<LoggedInAccount?> GetApprovedAccountAsync(int accountId);
    Task<string> RegisterAsync(string username, string password, string? ipAddress);
    Task UpdateLastLoginAsync(int accountId);
    Task<string> GenerateNewSecretKeyAsync(int loggedInAccountId, int accountId);
    Task<string> GenerateOwnSecretKeyAsync(int accountId, string password);
    Task ChangePasswordAsync(int accountId, string currentPassword, string newPassword);
    Task ResetPasswordAsync(string username, string secretKey, string newPassword);
    Task<List<AccountResource>> GetUsersAsync();
    Task UpdateAccountAsync(int loggedInAccountId, int accountId, RegistrationStatusEnum registrationStatus, List<string> roleNames);
}
