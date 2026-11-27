
using Backend.Communication.Internal;

namespace Backend.Logging;

// Custom ILogger implementation that puts log messages into the storage, from which FileLoggerBackgroundService writes them to the log file
public class FileLogger(string name, Func<FileLoggerConfiguration> getCurrentConfig, FileLoggerLogStorage storage) : ILogger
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
            storage.AddLog(new Log(logLevel, formatter(state, exception), exception, name));
        }
    }
}
