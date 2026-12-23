
using Backend.Communication.Internal;

namespace Backend.Logging;

// Puts log entries into the storage, which FileLoggerBackgroundService writes to the log file
public class FileLogger(string name, FileLoggerLogStorage storage) : ILogger
{
    public IDisposable? BeginScope<TState>(TState state) where TState : notnull
    {
        return default!;
    }

    // .NET leaves out what is below the level in the settings (Logging:FileLogger:LogLevel) before it gets here
    public bool IsEnabled(LogLevel logLevel)
    {
        return true;
    }

    public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
    {
        storage.AddLog(new Log(logLevel, formatter(state, exception), exception, name));
    }
}
