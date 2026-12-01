using Backend.Communication.Internal;
using Backend.Logging;
using DatabaseORM.Constants;

namespace Backend.BackgroundServices;

// Writes the log entries from FileLoggerLogStorage to a file per UTC day (Backend-Log-yyyy-MM-dd.txt) in the LogPath folder
public class FileLoggerBackgroundService(
    IConfiguration configuration,
    FileLoggerLogStorage storage,
    TimeProvider timeProvider
    ) : BackgroundService
{
    private const int MaxAttempts = 3;

    // Internal for the tests, whose clock moves only when they move it
    internal static readonly TimeSpan RetryDelay = TimeSpan.FromMilliseconds(100);

    private int droppedEntries;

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

    // Up to three tries, for a file that another program holds for a moment (a log viewer, a backup). An entry that still
    // fails is dropped and counted, and the count goes into the file with the next entry that gets through. Queueing the
    // failure as a log entry instead would fail again on a disk that stays unwritable, and fill the memory
    private async Task WriteAsync(string logDirectoryPath, Log log, CancellationToken stoppingToken)
    {
        string filePath = Path.Combine(logDirectoryPath, $"Backend-Log-{timeProvider.GetUtcNow():yyyy-MM-dd}.txt");
        string text = droppedEntries > 0
            ? $"Log entries that could not be written before this one: {droppedEntries}\n{log.Content}\n"
            : $"{log.Content}\n";

        for (int attempt = 1; ; attempt++)
        {
            try
            {
                await File.AppendAllTextAsync(filePath, text, stoppingToken);
                droppedEntries = 0;
                return;
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                if (attempt == MaxAttempts)
                {
                    droppedEntries++;
                    return;
                }

                await Task.Delay(RetryDelay, timeProvider, stoppingToken);
            }
        }
    }
}
