namespace Backend.Communication.Internal;

// Bound from Logging:FileLogger in the appsettings file
public class FileLoggerConfiguration
{
    public const LogLevel DefaultMinLogLevel = LogLevel.Warning;

    public int EventId { get; set; }

    public string MinLogLevel { get; set; } = DefaultMinLogLevel.ToString();

    // Null for a value that is no level's name, so a typo falls back to the default instead of throwing
    public LogLevel? ParsedMinLogLevel =>
        Enum.TryParse(MinLogLevel, ignoreCase: true, out LogLevel level) && Enum.IsDefined(level) ? level : null;
}
