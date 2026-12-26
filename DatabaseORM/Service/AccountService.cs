using DatabaseORM.Communication.Exceptions;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Constants;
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
    // Stands in for an account that doesn't exist, so neither the answer nor its time tells which names do
    private static readonly Account nobody = CreateNobody();

    // Checked here, so the account and its password hash stay in the database layer
    public async Task<LoggedInAccount?> ValidateLoginAsync(string username, string password)
    {
        username = username.Trim();
        Account account = await repository.FirstOrDefaultAsync(a => a.UserName == username, a => a.Roles) ?? nobody;

        // Always checked, as the hash is what takes the time
        bool isRightPassword = PasswordHasherTools.VerifyPassword(account, password, account.Password);

        return isRightPassword && account.RegistrationStatus == (byte) RegistrationStatusEnum.Approved
            ? Map<Account, LoggedInAccount>(account)
            : null;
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

    public async Task ThrowIfWrongPasswordAsync(int accountId, string password)
    {
        _ = await GetByPasswordAsync(accountId, password);
    }

    public async Task<string> GenerateNewSecretKeyAsync(int accountId)
    {
        return await ReplaceSecretKeyAsync(await GetChangeableAccountAsync(accountId));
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

    // Returns a new secret key, so one that got into other hands works only until its owner resets the password
    public async Task<string> ResetPasswordAsync(string username, string secretKey, string newPassword)
    {
        username = username.Trim();
        Account account = await repository.FirstOrDefaultAsync(a => a.UserName == username) ?? nobody;

        if (!PasswordHasherTools.VerifyPassword(account, secretKey, account.SecretKey))
        {
            throw new InvalidSecretException("Username or key incorrect!");
        }

        account.Password = PasswordHasherTools.GetHashBytes(account, newPassword);
        return await ReplaceSecretKeyAsync(account);
    }

    // The ones waiting for approval come first, each status by name
    public async Task<List<AccountResource>> GetUsersAsync()
    {
        List<Account> accounts = await repository.GetListAsync(null, a => a.UserName, true, a => a.Roles);
        return MapList<Account, AccountResource>(accounts.OrderBy(a => a.RegistrationStatus).ToList());
    }

    public async Task UpdateAccountAsync(int accountId, RegistrationStatusEnum registrationStatus, List<string> roleNames)
    {
        Account account = await GetChangeableAccountAsync(accountId);
        List<Role> roles = await roleRepository.GetListAsync(role => roleNames.Contains(role.Name));
        ThrowIfAdmin(roles);

        account.RegistrationStatus = (byte) registrationStatus;
        account.Roles = roles;

        _ = await repository.SaveChangesAsync();
    }

    // Admins are made and changed only in the database, so whoever gets into an admin's login can't make or lock out another
    private static void ThrowIfAdmin(IEnumerable<Role> roles)
    {
        if (roles.Any(role => role.Name == RoleConstants.Admin))
        {
            throw new AdminAccountException("An admin's account can't be made or changed here.");
        }
    }

    private async Task<Account> GetChangeableAccountAsync(int accountId)
    {
        Account account = await repository.FirstOrDefaultAsync(a => a.AccountId == accountId, a => a.Roles)
            ?? throw new NotFoundException("Account with that ID doesn't exist.");
        ThrowIfAdmin(account.Roles);

        return account;
    }

    private static Account CreateNobody()
    {
        Account account = new();
        account.Password = PasswordHasherTools.GetHashBytes(account, Guid.NewGuid().ToString());
        account.SecretKey = account.Password;

        return account;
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
