using Backend.Communication.Internal;
using Microsoft.Extensions.Options;
using System.Collections.Concurrent;

namespace Backend.Logging;

// Custom ILoggerProvider implementation that creates instances of FileLogger and manages their configuration and lifecycle
[ProviderAlias("FileLogger")]
public sealed class FileLoggerProvider : ILoggerProvider
{
    private readonly IDisposable? onChangeToken;
    private readonly FileLoggerLogStorage storage;
    private FileLoggerConfiguration currentConfig;
    private readonly ConcurrentDictionary<string, FileLogger> loggers = new(StringComparer.OrdinalIgnoreCase);

    public FileLoggerProvider(IOptionsMonitor<FileLoggerConfiguration> config, FileLoggerLogStorage storage)
    {
        this.storage = storage;
        currentConfig = config.CurrentValue;
        ReportUnknownMinLogLevel(currentConfig);

        onChangeToken = config.OnChange(updatedConfig =>
        {
            currentConfig = updatedConfig;
            ReportUnknownMinLogLevel(updatedConfig);
        });
    }

    public ILogger CreateLogger(string categoryName)
    {
        return loggers.GetOrAdd(categoryName, name => new FileLogger(name, GetCurrentConfig, storage));
    }

    private FileLoggerConfiguration GetCurrentConfig()
    {
        return currentConfig;
    }

    // Checked each time the settings are loaded rather than on every log call, so a typo is reported once, not per entry
    private void ReportUnknownMinLogLevel(FileLoggerConfiguration config)
    {
        if (config.ParsedMinLogLevel is null)
        {
            storage.AddLog(new Log(
                LogLevel.Warning,
                $"Logging:FileLogger:MinLogLevel '{config.MinLogLevel}' is not a log level, so {FileLoggerConfiguration.DefaultMinLogLevel} is used.",
                null,
                nameof(FileLoggerProvider)));
        }
    }

    public void Dispose()
    {
        loggers.Clear();
        onChangeToken?.Dispose();
    }
}
