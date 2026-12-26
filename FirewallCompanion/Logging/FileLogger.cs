using FirewallCompanion.Constants;
using Microsoft.Extensions.Logging;
using System.Globalization;

namespace FirewallCompanion.Logging;

// Appends the few entries there are to a file per UTC day at once, so it needs no queue as the backend does
public sealed class FileLogger(string logDirectoryPath, TimeProvider timeProvider) : ILogger, ILoggerProvider
{
    private readonly Lock writeLock = new();

    public ILogger CreateLogger(string categoryName)
    {
        return this;
    }

    public IDisposable? BeginScope<TState>(TState state) where TState : notnull
    {
        return null;
    }

    public bool IsEnabled(LogLevel logLevel)
    {
        return true;
    }

    public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
    {
        DateTimeOffset now = timeProvider.GetUtcNow();
        string timestamp = now.ToString(LoggingConstants.TimestampFormat, CultureInfo.InvariantCulture);
        string text = $"{timestamp}{logLevel}: {formatter(state, exception)}\n{(exception is null ? "" : $"{exception}\n")}";

        try
        {
            lock (writeLock)
            {
                _ = Directory.CreateDirectory(logDirectoryPath);
                File.AppendAllText(Path.Combine(logDirectoryPath, $"Firewall-Companion-Log-{now:yyyy-MM-dd}.txt"), text);
            }
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            // The console still has the entry, and the rules matter more than the log
        }
    }

    public void Dispose()
    {
    }
}
