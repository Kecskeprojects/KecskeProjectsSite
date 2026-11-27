
using Backend.Communication.Internal;

namespace Backend.Logging;

// Custom ILogger implementation that writes log messages to a thread-safe storage, which is then consumed by the FileLoggerBackgroundService to write them to files asynchronously
public class FileLogger(string name, Func<FileLoggerConfiguration> getCurrentConfig) : ILogger
{
    public IDisposable? BeginScope<TState>(TState state) where TState : notnull
    {
        return default!;
    }

    public bool IsEnabled(LogLevel logLevel)
    {
        LogLevel minLogLevel = getCurrentConfig().ParsedMinLogLevel ?? FileLoggerConfiguration.DefaultMinLogLevel;
        return minLogLevel <= logLevel;
    }

    public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
    {
        if (!IsEnabled(logLevel))
        {
            return;
        }

        FileLoggerConfiguration config = getCurrentConfig();
        if (config.EventId == 0 || config.EventId == eventId.Id)
        {
            FileLoggerLogStorage.AddLog(new Log(logLevel, formatter(state, exception), exception, name));
        }
    }
}
