using System.Collections.Concurrent;

namespace Backend.Logging;

// Custom ILoggerProvider implementation that creates instances of FileLogger and manages their lifecycle
[ProviderAlias("FileLogger")]
public sealed class FileLoggerProvider(FileLoggerLogStorage storage) : ILoggerProvider
{
    private readonly ConcurrentDictionary<string, FileLogger> loggers = new(StringComparer.OrdinalIgnoreCase);

    public ILogger CreateLogger(string categoryName)
    {
        return loggers.GetOrAdd(categoryName, name => new FileLogger(name, storage));
    }

    public void Dispose()
    {
        loggers.Clear();
    }
}
