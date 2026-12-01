using System.Globalization;

namespace Backend.Tools;

public static class StringTools
{
    // Only the form Windows Firewall accepts: no signs, spaces or leading zeros, which byte.TryParse allows
    public static bool ValidateIPv4(string ipString)
    {
        if (string.IsNullOrWhiteSpace(ipString))
        {
            return false;
        }

        string[] splitValues = ipString.Split('.');
        return splitValues.Length == 4
            && splitValues.All(IsIPv4Part);
    }

    private static bool IsIPv4Part(string part)
    {
        return byte.TryParse(part, NumberStyles.None, CultureInfo.InvariantCulture, out byte value)
            && value.ToString(CultureInfo.InvariantCulture) == part;
    }
}
