namespace Backend.Communication.Internal;

// Bound from Logging:FileLogger in the appsettings file
public class FileLoggerConfiguration
{
    public const LogLevel DefaultMinLogLevel = LogLevel.Warning;

    public int EventId { get; set; }

    public string MinLogLevel { get; set; } = DefaultMinLogLevel.ToString();

    // MinLogLevel as a level, matched in any case. Null for a value that is no level's name (a typo), so that the loggers
    // fall back to DefaultMinLogLevel instead of throwing on every log call, which would fail every request that logs
    public LogLevel? ParsedMinLogLevel =>
        Enum.TryParse(MinLogLevel, ignoreCase: true, out LogLevel level) && Enum.IsDefined(level) ? level : null;
}
