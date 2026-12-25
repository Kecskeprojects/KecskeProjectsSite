using Backend.Tools;
using DatabaseORM.Communication.Resource;
using Microsoft.AspNetCore.Authentication.Cookies;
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
    public void CreateAccountClaimsPrincipal_NoRoles_ReadsBackAnEmptyRoleList()
    {
        LoggedInAccount account = new() { AccountId = 7, UserName = "kecske", Roles = [] };

        LoggedInAccount? readBack = ClaimsPrincipalTools.GetLoggedInAccount(ClaimsPrincipalTools.CreateAccountClaimsPrincipal(account));

        Assert.NotNull(readBack);
        Assert.Empty(readBack.Roles);
    }

    // [Authorize(Roles = "...")] asks IsInRole, which reads the ClaimTypes.Role claims of an authenticated identity
    [Fact]
    public void CreateAccountClaimsPrincipal_Roles_CountForAuthorization()
    {
        ClaimsPrincipal principal = ClaimsPrincipalTools.CreateAccountClaimsPrincipal(
            new LoggedInAccount { AccountId = 7, UserName = "kecske", Roles = ["Admin"] });

        Assert.True(principal.Identity?.IsAuthenticated);
        Assert.Equal(CookieAuthenticationDefaults.AuthenticationScheme, principal.Identity?.AuthenticationType);
        Assert.True(principal.IsInRole("Admin"));
        Assert.False(principal.IsInRole("Uploader"));
    }

    [Fact]
    public void GetLoggedInAccount_NotLoggedIn_ReturnsNull()
    {
        Assert.Null(ClaimsPrincipalTools.GetLoggedInAccount(new ClaimsPrincipal()));
        Assert.Null(ClaimsPrincipalTools.GetLoggedInAccount(new ClaimsPrincipal(new ClaimsIdentity())));
    }

    // Without an authentication type an identity isn't authenticated, whatever claims it holds
    [Fact]
    public void GetLoggedInAccount_IdentityWithoutAuthenticationType_ReturnsNull()
    {
        ClaimsIdentity identity = new([new Claim(ClaimTypes.NameIdentifier, "7"), new Claim(ClaimTypes.Role, "Admin")]);

        Assert.Null(ClaimsPrincipalTools.GetLoggedInAccount(new ClaimsPrincipal(identity)));
    }

    // Reading the account never throws; account ID 0 matches no row
    [Fact]
    public void GetLoggedInAccount_NameIdentifierNotANumber_GivesAccountIdZero()
    {
        ClaimsIdentity identity = new(
            [new Claim(ClaimTypes.NameIdentifier, "kecske"), new Claim(ClaimTypes.Name, "kecske")],
            CookieAuthenticationDefaults.AuthenticationScheme);

        LoggedInAccount? account = ClaimsPrincipalTools.GetLoggedInAccount(new ClaimsPrincipal(identity));

        Assert.NotNull(account);
        Assert.Equal(0, account.AccountId);
        Assert.Equal("kecske", account.UserName);
    }
}
