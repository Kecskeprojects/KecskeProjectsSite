using Backend.Tools;
using DatabaseORM.Communication.Resource;
using System.Security.Claims;

namespace Tests.Unit.Backend.Tools;

// The login cookie holds these claims, and every request reads the account back from them
public class ClaimsPrincipalToolsTests
{
    [Fact]
    public void CreateAccountClaimsPrincipal_Account_ReadsBackAsTheSameAccount()
    {
        LoggedInAccount account = new() { AccountId = 7, UserName = "kecske", Roles = ["Admin", "Uploader"], PasswordMark = "A1" };

        LoggedInAccount? readBack = ClaimsPrincipalTools.GetLoggedInAccount(ClaimsPrincipalTools.CreateAccountClaimsPrincipal(account));

        Assert.NotNull(readBack);
        Assert.Equal(7, readBack.AccountId);
        Assert.Equal("kecske", readBack.UserName);
        string[] expectedRoles = ["Admin", "Uploader"];
        Assert.Equal(expectedRoles, readBack.Roles);
        Assert.Equal("A1", readBack.PasswordMark);
    }

    [Fact]
    public void GetLoggedInAccount_NotLoggedIn_ReturnsNull()
    {
        Assert.Null(ClaimsPrincipalTools.GetLoggedInAccount(new ClaimsPrincipal()));
        Assert.Null(ClaimsPrincipalTools.GetLoggedInAccount(new ClaimsPrincipal(new ClaimsIdentity())));
    }
}
