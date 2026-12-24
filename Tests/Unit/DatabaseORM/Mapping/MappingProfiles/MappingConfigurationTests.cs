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

    [Fact]
    public void Map_AccountToResource_CopiesTheFieldsAndTakesTheRoleNames()
    {
        AccountResource resource = NewAccount("Admin", "Uploader").Adapt<AccountResource>(config);

        Assert.Equal(7, resource.AccountId);
        Assert.Equal("kecske", resource.UserName);
        Assert.Equal(RegistrationStatusEnum.Approved, resource.RegistrationStatus);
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
    public void Map_FileDirectoryToResource_TakesThePathAndRoleNames()
    {
        FileDirectory fileDirectory = new() { FileDirectoryId = 3, Path = "Videos/2024" };
        fileDirectory.Roles.Add(new Role { Name = "Family" });

        FileDirectoryResource resource = fileDirectory.Adapt<FileDirectoryResource>(config);

        Assert.Equal("Videos/2024", resource.Path);
        Assert.Equal("Family", Assert.Single(resource.Roles));
    }

    [Theory]
    [InlineData(@"Videos\Private")]
    [InlineData("Videos/Private/")]
    [InlineData(@"\Videos\Private\")]
    public void Map_FileDirectoryWithOtherSeparators_GivesThePathAsItIsCompared(string path)
    {
        FileDirectoryResource resource = new FileDirectory { Path = path }.Adapt<FileDirectoryResource>(config);

        Assert.Equal("Videos/Private", resource.Path);
    }

    [Fact]
    public void Map_PermittedIpAddressToResource_TakesTheUserNameOfItsAccount()
    {
        PermittedIpAddress entry = new() { IpAddress = "1.2.3.4", ExpiresOnUtc = createdOnUtc, Account = NewAccount() };

        PermittedIpAddressResource resource = entry.Adapt<PermittedIpAddressResource>(config);

        Assert.Equal(("1.2.3.4", "kecske", createdOnUtc), (resource.IpAddress, resource.UserName, resource.ExpiresOnUtc));
    }

    private static Account NewAccount(params string[] roleNames)
    {
        Account account = new()
        {
            AccountId = 7,
            UserName = "kecske",
            Password = [1, 2, 3],
            SecretKey = [4, 5, 6],
            RegistrationStatus = (byte) RegistrationStatusEnum.Approved,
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
