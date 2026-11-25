using System.Globalization;

namespace Backend.Tools;

public static class StringTools
{
    // True only for the form Windows Firewall accepts: four numbers from 0 to 255 without signs, spaces or leading zeros.
    // The firewall rejects "01.2.3.4", " 1.2.3.4" and "+1.2.3.4" (checked 2026-11-25), which byte.TryParse's defaults allow.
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
