using DatabaseORM.Communication.Exceptions;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Enums;
using DatabaseORM.Interface.Repository;
using DatabaseORM.Mapping.MappingProfiles;
using DatabaseORM.Model;
using DatabaseORM.Service;
using Mapster;
using NSubstitute;
using System.Text;
using Tests.Common.Tools;
using Tests.Mocks.Database;

namespace Tests.Unit.DatabaseORM.Service;

// The repository answers from a list of rows, so an account is set up as in the app: registered through the service, then
// approved on its row. The hashes are real, so these tests check the password and the secret key too.
[Collection(MapsterGlobalSettingsCollection.Name)]
public class AccountServiceTests
{
    private const int AccountId = 7;
    private const int AdminAccountId = 1;
    private const string UserName = "kecske";
    private const string Password = "correct horse battery staple";
    private const string NewPassword = "new password";

    private readonly IGenericRepository<Account> repository = Substitute.For<IGenericRepository<Account>>();
    private readonly List<Account> accounts;
    private readonly AccountService service;

    public AccountServiceTests()
    {
        MappingConfiguration.RegisterMappings(TypeAdapterConfig.GlobalSettings);
        accounts = repository.HasRows();
        repository.FindsRowsBy(accounts, account => account.AccountId);
        service = new AccountService(repository, Substitute.For<IGenericRepository<Role>>());
    }

    #region RegisterAsync
    [Fact]
    public async Task RegisterAsync_NewName_AddsAnUnapprovedAccountWithHashedSecrets()
    {
        string secretKey = await service.RegisterAsync($"  {UserName} ", Password, null);

        Account account = Assert.Single(accounts);
        Assert.Equal(UserName, account.UserName);
        Assert.Equal((byte) RegistrationStatusEnum.Waiting, account.RegistrationStatus);
        Assert.True(Guid.TryParse(secretKey, out _));
        Assert.NotEqual(Encoding.UTF8.GetBytes(Password), account.Password);
        Assert.NotEqual(Encoding.UTF8.GetBytes(secretKey), account.SecretKey);
    }

    [Fact]
    public async Task RegisterAsync_TakenName_ThrowsConflictAndAddsNothing()
    {
        _ = await service.RegisterAsync(UserName, Password, null);

        _ = await Assert.ThrowsAsync<ConflictException>(() => service.RegisterAsync(UserName, "other password", null));
        _ = Assert.Single(accounts);
    }
    #endregion

    #region ValidateLoginAsync
    [Fact]
    public async Task ValidateLoginAsync_ApprovedAccountAndRightPassword_ReturnsTheAccountWithItsRoleNames()
    {
        _ = await RegisterApprovedAccountAsync("Admin");

        LoggedInAccount? loggedIn = await service.ValidateLoginAsync(UserName, Password);

        Assert.NotNull(loggedIn);
        Assert.Equal(AccountId, loggedIn.AccountId);
        Assert.Equal(UserName, loggedIn.UserName);
        Assert.Equal("Admin", Assert.Single(loggedIn.Roles));
    }

    [Fact]
    public async Task ValidateLoginAsync_NameWithSpaces_IsTrimmed()
    {
        _ = await RegisterApprovedAccountAsync();

        Assert.NotNull(await service.ValidateLoginAsync($" {UserName}  ", Password));
    }

    [Fact]
    public async Task ValidateLoginAsync_WrongPassword_ReturnsNull()
    {
        _ = await RegisterApprovedAccountAsync();

        Assert.Null(await service.ValidateLoginAsync(UserName, "wrong password"));
    }

    // A new account can't log in until its registration is approved
    [Theory]
    [InlineData(RegistrationStatusEnum.Waiting)]
    [InlineData(RegistrationStatusEnum.Rejected)]
    public async Task ValidateLoginAsync_UnapprovedAccount_ReturnsNull(RegistrationStatusEnum status)
    {
        _ = await service.RegisterAsync(UserName, Password, null);
        Assert.Single(accounts).RegistrationStatus = (byte) status;

        Assert.Null(await service.ValidateLoginAsync(UserName, Password));
    }

    [Fact]
    public async Task ValidateLoginAsync_UnknownName_ReturnsNull()
    {
        _ = await RegisterApprovedAccountAsync();

        Assert.Null(await service.ValidateLoginAsync("someone else", Password));
    }
    #endregion

    #region ResetPasswordAsync
    [Fact]
    public async Task ResetPasswordAsync_RightSecretKey_ReplacesThePassword()
    {
        string secretKey = await RegisterApprovedAccountAsync();

        await service.ResetPasswordAsync(UserName, secretKey, NewPassword);

        Assert.NotNull(await service.ValidateLoginAsync(UserName, NewPassword));
        Assert.Null(await service.ValidateLoginAsync(UserName, Password));
        _ = repository.Received(1).SaveChangesAsync(Arg.Any<bool>());
    }

    [Fact]
    public async Task ResetPasswordAsync_WrongSecretKey_ThrowsInvalidSecretAndKeepsThePassword()
    {
        _ = await RegisterApprovedAccountAsync();

        _ = await Assert.ThrowsAsync<InvalidSecretException>(
            () => service.ResetPasswordAsync(UserName, Guid.NewGuid().ToString(), NewPassword));

        Assert.NotNull(await service.ValidateLoginAsync(UserName, Password));
    }

    [Fact]
    public async Task ResetPasswordAsync_UnknownName_ThrowsNotFound()
    {
        _ = await Assert.ThrowsAsync<NotFoundException>(
            () => service.ResetPasswordAsync(UserName, Guid.NewGuid().ToString(), NewPassword));
    }
    #endregion

    #region GenerateNewSecretKeyAsync
    [Fact]
    public async Task GenerateNewSecretKeyAsync_Account_ReplacesTheOldKey()
    {
        string oldKey = await RegisterApprovedAccountAsync();

        string newKey = await service.GenerateNewSecretKeyAsync(AdminAccountId, AccountId);

        Assert.NotEqual(oldKey, newKey);
        _ = await Assert.ThrowsAsync<InvalidSecretException>(() => service.ResetPasswordAsync(UserName, oldKey, NewPassword));
        await service.ResetPasswordAsync(UserName, newKey, NewPassword);
        Assert.NotNull(await service.ValidateLoginAsync(UserName, NewPassword));
    }

    [Fact]
    public async Task GenerateNewSecretKeyAsync_UnknownId_ThrowsNotFound()
    {
        _ = await Assert.ThrowsAsync<NotFoundException>(() => service.GenerateNewSecretKeyAsync(AdminAccountId, AccountId));
    }
    #endregion

    #region GenerateOwnSecretKeyAsync
    [Fact]
    public async Task GenerateOwnSecretKeyAsync_RightPassword_ReplacesTheOldKey()
    {
        string oldKey = await RegisterApprovedAccountAsync();

        string newKey = await service.GenerateOwnSecretKeyAsync(AccountId, Password);

        _ = await Assert.ThrowsAsync<InvalidSecretException>(() => service.ResetPasswordAsync(UserName, oldKey, NewPassword));
        await service.ResetPasswordAsync(UserName, newKey, NewPassword);
    }

    [Fact]
    public async Task GenerateOwnSecretKeyAsync_WrongPassword_ThrowsInvalidSecretAndKeepsTheKey()
    {
        string key = await RegisterApprovedAccountAsync();

        _ = await Assert.ThrowsAsync<InvalidSecretException>(() => service.GenerateOwnSecretKeyAsync(AccountId, "wrong password"));

        await service.ResetPasswordAsync(UserName, key, NewPassword);
    }
    #endregion

    #region ChangePasswordAsync
    [Fact]
    public async Task ChangePasswordAsync_RightPassword_ReplacesIt()
    {
        _ = await RegisterApprovedAccountAsync();

        await service.ChangePasswordAsync(AccountId, Password, NewPassword);

        Assert.Null(await service.ValidateLoginAsync(UserName, Password));
        Assert.NotNull(await service.ValidateLoginAsync(UserName, NewPassword));
        _ = repository.Received(1).SaveChangesAsync(Arg.Any<bool>());
    }

    [Fact]
    public async Task ChangePasswordAsync_WrongPassword_ThrowsInvalidSecretAndKeepsThePassword()
    {
        _ = await RegisterApprovedAccountAsync();

        _ = await Assert.ThrowsAsync<InvalidSecretException>(() => service.ChangePasswordAsync(AccountId, "wrong password", NewPassword));

        Assert.NotNull(await service.ValidateLoginAsync(UserName, Password));
    }
    #endregion

    #region UpdateAccountAsync
    [Fact]
    public async Task UpdateAccountAsync_UnknownId_ThrowsNotFound()
    {
        _ = await Assert.ThrowsAsync<NotFoundException>(() => service.UpdateAccountAsync(AdminAccountId, AccountId, RegistrationStatusEnum.Approved, []));
    }
    #endregion

    #region UpdateLastLoginAsync
    [Fact]
    public async Task UpdateLastLoginAsync_Account_RecordsTheTimeAndSaves()
    {
        _ = await RegisterApprovedAccountAsync();
        DateTime before = DateTime.UtcNow;

        await service.UpdateLastLoginAsync(AccountId);

        DateTime lastLogin = Assert.NotNull(Assert.Single(accounts).LastLoginOnUtc);
        Assert.InRange(lastLogin, before, DateTime.UtcNow);
        _ = repository.Received(1).SaveChangesAsync(Arg.Any<bool>());
    }

    [Fact]
    public async Task UpdateLastLoginAsync_UnknownId_ThrowsNotFound()
    {
        _ = await Assert.ThrowsAsync<NotFoundException>(() => service.UpdateLastLoginAsync(AccountId));
    }
    #endregion

    // Registers the account, approves it and gives it the ID and roles; returns its secret key
    private async Task<string> RegisterApprovedAccountAsync(params string[] roleNames)
    {
        string secretKey = await service.RegisterAsync(UserName, Password, null);

        Account account = Assert.Single(accounts);
        account.AccountId = AccountId;
        account.RegistrationStatus = (byte) RegistrationStatusEnum.Approved;
        foreach (string roleName in roleNames)
        {
            account.Roles.Add(new Role { Name = roleName });
        }

        return secretKey;
    }
}
