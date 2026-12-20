using DatabaseORM.Communication.Resource;
using DatabaseORM.Enums;
using DatabaseORM.Mapping.MappingProfiles;
using DatabaseORM.Model;
using Mapster;

namespace Tests.Unit.DatabaseORM.Mapping.MappingProfiles;

// A config of their own, so the tests don't share Mapster's global settings with the app's registration
public class MappingConfigurationTests
{
    private static readonly DateTime createdOnUtc = new(2026, 1, 2, 3, 4, 5, DateTimeKind.Utc);
    private static readonly DateTime modifiedOnUtc = createdOnUtc.AddDays(1);
    private static readonly DateTime lastLoginOnUtc = createdOnUtc.AddDays(2);

    private readonly TypeAdapterConfig config = new();

    public MappingConfigurationTests()
    {
        MappingConfiguration.RegisterMappings(config);
    }

    // Mapster leaves a resource member without a source empty, without an error. With RequireDestinationMemberSource,
    // compiling such a mapping throws, and RegisterMappings compiles every mapping it registers
    [Fact]
    public void RegisterMappings_StrictConfig_GivesEveryResourceMemberASource()
    {
        MappingConfiguration.RegisterMappings(new TypeAdapterConfig { RequireDestinationMemberSource = true });
    }

    // Proves the check above can fail: a directory has none of a resource's account members
    [Fact]
    public void RequireDestinationMemberSource_MemberWithoutASource_ThrowsOnCompile()
    {
        TypeAdapterConfig strictConfig = new() { RequireDestinationMemberSource = true };

        _ = Assert.ThrowsAny<Exception>(() => strictConfig.NewConfig<FileDirectory, AccountResource>().Compile());
    }

    [Fact]
    public void Map_AccountToResource_CopiesTheFieldsAndTakesTheRoleNames()
    {
        AccountResource resource = NewAccount("Admin", "Uploader").Adapt<AccountResource>(config);

        Assert.Equal(7, resource.AccountId);
        Assert.Equal("kecske", resource.UserName);
        Assert.Equal(RegistrationStatus.Approved, resource.RegistrationStatus);
        Assert.Equal(lastLoginOnUtc, resource.LastLoginOnUtc);
        Assert.Equal(createdOnUtc, resource.CreatedOnUtc);
        Assert.Equal(modifiedOnUtc, resource.ModifiedOnUtc);
        string[] expectedRoles = ["Admin", "Uploader"];
        Assert.Equal(expectedRoles, resource.Roles);
    }

    [Fact]
    public void Map_AccountToLoggedInAccount_TakesTheIdNameAndRoleNames()
    {
        LoggedInAccount loggedInAccount = NewAccount("Admin").Adapt<LoggedInAccount>(config);

        Assert.Equal(7, loggedInAccount.AccountId);
        Assert.Equal("kecske", loggedInAccount.UserName);
        Assert.Equal("Admin", Assert.Single(loggedInAccount.Roles));
    }

    [Fact]
    public void Map_AccountWithoutRoles_GivesEmptyRoleLists()
    {
        Account account = NewAccount();

        Assert.Empty(account.Adapt<AccountResource>(config).Roles);
        Assert.Empty(account.Adapt<LoggedInAccount>(config).Roles);
    }

    [Fact]
    public void Map_FileDirectoryToResource_CopiesTheFields()
    {
        FileDirectory directory = new() { FileDirectoryId = 3, RelativePath = "Videos", DisplayName = "Videók" };

        FileDirectoryResource resource = directory.Adapt<FileDirectoryResource>(config);

        Assert.Equal(3, resource.FileDirectoryId);
        Assert.Equal("Videos", resource.RelativePath);
        Assert.Equal("Videók", resource.DisplayName);
    }

    private static Account NewAccount(params string[] roleNames)
    {
        Account account = new()
        {
            AccountId = 7,
            UserName = "kecske",
            Password = [1, 2, 3],
            SecretKey = [4, 5, 6],
            RegistrationStatus = (byte) RegistrationStatus.Approved,
            LastLoginOnUtc = lastLoginOnUtc,
            CreatedOnUtc = createdOnUtc,
            ModifiedOnUtc = modifiedOnUtc,
        };

        foreach (string roleName in roleNames)
        {
            account.Roles.Add(new Role { Name = roleName });
        }

        return account;
    }
}
