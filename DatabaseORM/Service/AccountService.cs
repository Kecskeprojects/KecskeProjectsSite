using DatabaseORM.Communication.Exceptions;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Enums;
using DatabaseORM.Interface.Repository;
using DatabaseORM.Interface.Service;
using DatabaseORM.Model;
using DatabaseORM.Tools;

namespace DatabaseORM.Service;

internal sealed class AccountService(
    IGenericRepository<Account> repository,
    IGenericRepository<Role> roleRepository
    ) : GenericService<Account>(repository), IAccountService
{
    // Checked here, so the account and its password hash stay in the database layer
    public async Task<LoggedInAccount?> ValidateLoginAsync(string username, string password)
    {
        username = username.Trim();
        Account? account = await repository.FirstOrDefaultAsync(a => a.UserName == username, a => a.Roles);

        if (account is null
            || account.RegistrationStatus != (byte) RegistrationStatusEnum.Approved
            || !PasswordHasherTools.VerifyPassword(account, password, account.Password))
        {
            return null;
        }

        return Map<Account, LoggedInAccount>(account);
    }

    public async Task<LoggedInAccount?> GetApprovedAccountAsync(int accountId)
    {
        Account? account = await repository.FirstOrDefaultAsync(a => a.AccountId == accountId, a => a.Roles);

        return account?.RegistrationStatus == (byte) RegistrationStatusEnum.Approved
            ? Map<Account, LoggedInAccount>(account)
            : null;
    }

    // Returns the secret key, the only way to reset the password
    public async Task<string> RegisterAsync(string username, string password, string? ipAddress)
    {
        username = username.Trim();
        // The column's collation is case-insensitive, so this also catches names differing only in case
        bool usernameAlreadyRegistered = await repository.ExistsAsync(a => a.UserName == username);
        if (usernameAlreadyRegistered)
        {
            throw new ConflictException("Username already exists.");
        }

        Account account = new()
        {
            UserName = username,
            RegistrationIpAddress = ipAddress
        };

        //Secret key used to reset password
        string uuid = Guid.NewGuid().ToString();
        account.SecretKey = PasswordHasherTools.GetHashBytes(account, uuid);
        account.Password = PasswordHasherTools.GetHashBytes(account, password);

        _ = await repository.AddAsync(account);

        return uuid;
    }

    public async Task UpdateLastLoginAsync(int accountId)
    {
        Account account = await GetByIdAsync(accountId);
        account.LastLoginOnUtc = DateTime.UtcNow;

        _ = await repository.SaveChangesAsync();
    }

    public async Task<string> GenerateNewSecretKeyAsync(int loggedInAccountId, int accountId)
    {
        // Their own one takes the password, or a browser left logged in would be enough to take the account over
        ThrowIfOwnAccount(loggedInAccountId, accountId);

        return await ReplaceSecretKeyAsync(await GetByIdAsync(accountId));
    }

    public async Task<string> GenerateOwnSecretKeyAsync(int accountId, string password)
    {
        return await ReplaceSecretKeyAsync(await GetByPasswordAsync(accountId, password));
    }

    public async Task ChangePasswordAsync(int accountId, string currentPassword, string newPassword)
    {
        Account account = await GetByPasswordAsync(accountId, currentPassword);
        account.Password = PasswordHasherTools.GetHashBytes(account, newPassword);
        _ = await repository.SaveChangesAsync();
    }

    public async Task ResetPasswordAsync(string username, string secretKey, string newPassword)
    {
        username = username.Trim();
        Account account = await repository.FirstOrDefaultAsync(a => a.UserName == username)
            ?? throw new NotFoundException("Account with that name doesn't exist.");

        if (!PasswordHasherTools.VerifyPassword(account, secretKey, account.SecretKey))
        {
            throw new InvalidSecretException("Key is incorrect.");
        }

        account.Password = PasswordHasherTools.GetHashBytes(account, newPassword);
        _ = await repository.SaveChangesAsync();
    }

    // The ones waiting for approval come first, each status by name
    public async Task<List<AccountResource>> GetUsersAsync()
    {
        List<Account> accounts = await repository.GetListAsync(null, a => a.UserName, true, a => a.Roles);
        return MapList<Account, AccountResource>(accounts.OrderBy(a => a.RegistrationStatus).ToList());
    }

    public async Task UpdateAccountAsync(int loggedInAccountId, int accountId, RegistrationStatusEnum registrationStatus, List<string> roleNames)
    {
        // Whoever takes their own Admin role or approval couldn't give it back
        ThrowIfOwnAccount(loggedInAccountId, accountId);

        Account account = await repository.FirstOrDefaultAsync(a => a.AccountId == accountId, a => a.Roles)
            ?? throw new NotFoundException("Account with that ID doesn't exist.");

        account.RegistrationStatus = (byte) registrationStatus;
        account.Roles = await roleRepository.GetListAsync(role => roleNames.Contains(role.Name));

        _ = await repository.SaveChangesAsync();
    }

    private static void ThrowIfOwnAccount(int loggedInAccountId, int accountId)
    {
        if (accountId == loggedInAccountId)
        {
            throw new OwnAccountException("You can't change your own account here.");
        }
    }

    private async Task<string> ReplaceSecretKeyAsync(Account account)
    {
        string uuid = Guid.NewGuid().ToString();
        account.SecretKey = PasswordHasherTools.GetHashBytes(account, uuid);
        _ = await repository.SaveChangesAsync();

        return uuid;
    }

    private async Task<Account> GetByPasswordAsync(int accountId, string password)
    {
        Account account = await GetByIdAsync(accountId);
        return PasswordHasherTools.VerifyPassword(account, password, account.Password)
            ? account
            : throw new InvalidSecretException("Your current password is incorrect.");
    }

    private async Task<Account> GetByIdAsync(int accountId)
    {
        return await repository.FindByIdAsync(accountId)
            ?? throw new NotFoundException("Account with that ID doesn't exist.");
    }
}
