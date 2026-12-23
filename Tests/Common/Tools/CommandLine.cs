namespace Tests.Common.Tools;

internal static class CommandLine
{
    // "-ss 6" is the option -ss with the value 6
    public static string ValueAfter(List<string> arguments, string option)
    {
        return arguments[arguments.IndexOf(option) + 1];
    }
}
