using DatabaseORM.Constants;
using DatabaseORM.Model;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;
using System.Security.Cryptography;
using System.Text;

namespace DatabaseORM.Tools;

// Internal: passwords and secret keys are hashed and checked only inside the database layer (AccountService)
internal static class PasswordHasherTools
{
    private static readonly PasswordHasher<Account> hasher = new(Options.Create(new PasswordHasherOptions { IterationCount = PasswordConstants.HashIterationCount }));

    public static byte[] GetHashBytes(Account account, string password)
    {
        string hash = hasher.HashPassword(account, password);

        return Encoding.UTF8.GetBytes(hash);
    }

    // The hash is salted, so even the same password set again gives another mark
    public static string GetMark(byte[] hashedPassword)
    {
        return Convert.ToHexString(SHA256.HashData(hashedPassword));
    }

    public static bool VerifyPassword(Account account, string rawPassword, byte[] hashedPassword)
    {
        string hashedPasswordString = Encoding.UTF8.GetString(hashedPassword);
        PasswordVerificationResult result = hasher.VerifyHashedPassword(account, hashedPasswordString, rawPassword);

        return result != PasswordVerificationResult.Failed;
    }
}
