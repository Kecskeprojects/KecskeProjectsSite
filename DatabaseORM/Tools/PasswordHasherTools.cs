using DatabaseORM.Model;
using Microsoft.AspNetCore.Identity;
using System.Text;

namespace DatabaseORM.Tools;

// Internal: passwords and secret keys are hashed and checked only inside the database layer (AccountService)
internal static class PasswordHasherTools
{
    public static byte[] GetHashBytes(Account account, string password)
    {
        PasswordHasher<Account> hasher = new();
        string hash = hasher.HashPassword(account, password);

        return Encoding.UTF8.GetBytes(hash);
    }

    public static bool VerifyPassword(Account account, string rawPassword, byte[] hashedPassword)
    {
        PasswordHasher<Account> hasher = new();

        string hashedPasswordString = Encoding.UTF8.GetString(hashedPassword);
        PasswordVerificationResult result = hasher.VerifyHashedPassword(account, hashedPasswordString, rawPassword);

        return result != PasswordVerificationResult.Failed;
    }
}
