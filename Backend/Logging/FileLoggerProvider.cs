using Backend.Communication.Internal;
using Microsoft.Extensions.Options;
using System.Collections.Concurrent;

namespace Backend.Logging;

// Custom ILoggerProvider implementation that creates instances of FileLogger and manages their configuration and lifecycle
[ProviderAlias("FileLogger")]
public sealed class FileLoggerProvider : ILoggerProvider
{
    private readonly IDisposable? _onChangeToken;
    private readonly FileLoggerLogStorage _storage;
    private FileLoggerConfiguration _currentConfig;
    private readonly ConcurrentDictionary<string, FileLogger> _loggers = new(StringComparer.OrdinalIgnoreCase);

    public FileLoggerProvider(IOptionsMonitor<FileLoggerConfiguration> config, FileLoggerLogStorage storage)
    {
        _storage = storage;
        _currentConfig = config.CurrentValue;
        ReportUnknownMinLogLevel(_currentConfig);

        _onChangeToken = config.OnChange(updatedConfig =>
        {
            _currentConfig = updatedConfig;
            ReportUnknownMinLogLevel(updatedConfig);
        });
    }

    public ILogger CreateLogger(string categoryName)
    {
        return _loggers.GetOrAdd(categoryName, name => new FileLogger(name, GetCurrentConfig, _storage));
    }

    private FileLoggerConfiguration GetCurrentConfig()
    {
        return _currentConfig;
    }

    // Checked each time the settings are loaded rather than on every log call, so a typo is reported once, not per entry
    private void ReportUnknownMinLogLevel(FileLoggerConfiguration config)
    {
        if (config.ParsedMinLogLevel is null)
        {
            _storage.AddLog(new Log(
                LogLevel.Warning,
                $"Logging:FileLogger:MinLogLevel '{config.MinLogLevel}' is not a log level, so {FileLoggerConfiguration.DefaultMinLogLevel} is used.",
                null,
                nameof(FileLoggerProvider)));
        }
    }

    public void Dispose()
    {
        _loggers.Clear();
        _onChangeToken?.Dispose();
    }
}
