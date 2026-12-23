using Backend.Communication.Internal;
using Backend.Logging;
using DatabaseORM.Constants;

namespace Backend.BackgroundServices;

// Writes the log entries to a file per UTC day in the LogPath folder
public class FileLoggerBackgroundService(
    IConfiguration configuration,
    FileLoggerLogStorage storage,
    TimeProvider timeProvider
    ) : BackgroundService
{
    private const int MaxAttempts = 3;

    // Internal for the tests, whose clock moves only when they move it
    internal static readonly TimeSpan RetryDelay = TimeSpan.FromMilliseconds(100);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        string logDirectoryPath = configuration.GetValue<string>(ConfigurationKeys.LogPathKey) ?? "log";
        if (!Path.IsPathFullyQualified(logDirectoryPath))
        {
            logDirectoryPath = Path.Combine(AppContext.BaseDirectory, logDirectoryPath);
        }

        _ = Directory.CreateDirectory(logDirectoryPath);

        try
        {
            // Waits for entries without holding a thread, so the host's startup isn't blocked either
            await foreach (Log log in storage.ReadAllAsync(stoppingToken))
            {
                await WriteAsync(logDirectoryPath, log, stoppingToken);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // The app is stopping
        }
    }

    // An entry that still fails at the last try is lost. Logging that would only fail again
    private async Task WriteAsync(string logDirectoryPath, Log log, CancellationToken stoppingToken)
    {
        string filePath = Path.Combine(logDirectoryPath, $"Backend-Log-{timeProvider.GetUtcNow():yyyy-MM-dd}.txt");
        for (int attempt = 1; attempt <= MaxAttempts; attempt++)
        {
            try
            {
                await File.AppendAllTextAsync(filePath, $"{log.Content}\n", stoppingToken);
                return;
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                await Task.Delay(RetryDelay, timeProvider, stoppingToken);
            }
        }
    }
}
