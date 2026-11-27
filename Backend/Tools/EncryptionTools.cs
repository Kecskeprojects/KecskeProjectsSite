using System.Security.Cryptography;
using System.Text;

namespace Backend.Tools;

public static class EncryptionTools
{
    // A file's identifier in the download URL. Lower-cased with the invariant culture, because Windows paths are
    // case-insensitive and the identifier must not change with the server's culture (Turkish turns "I" into "ı")
    public static string GetMD5HashHexString(string fullPath)
    {
        byte[] stringBytes = Encoding.UTF8.GetBytes(fullPath.ToLowerInvariant());
        byte[] hash = MD5.HashData(stringBytes);
        return Convert.ToHexStringLower(hash);
    }
}
