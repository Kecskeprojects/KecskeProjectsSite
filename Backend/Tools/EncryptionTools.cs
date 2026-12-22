using System.Security.Cryptography;
using System.Text;

namespace Backend.Tools;

public static class EncryptionTools
{
    // Names what is kept for a file: its thumbnail and its unfinished upload. Lower-cased, as Windows ignores the case, and with the
    // invariant culture, so it doesn't depend on the server's
    public static string GetMD5HashHexString(string fullPath)
    {
        byte[] stringBytes = Encoding.UTF8.GetBytes(fullPath.ToLowerInvariant());
        byte[] hash = MD5.HashData(stringBytes);
        return Convert.ToHexStringLower(hash);
    }
}
