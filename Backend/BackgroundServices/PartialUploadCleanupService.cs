using Backend.Constants;
using Backend.Tools;
using DatabaseORM.Constants;

namespace Backend.BackgroundServices;

// Deletes abandoned partial uploads under the base folder, at startup and then every hour
public class PartialUploadCleanupService(
    ILogger<PartialUploadCleanupService> logger,
    IConfiguration configuration,
    TimeProvider timeProvider
    ) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // A PeriodicTimer never overlaps runs: a tick that comes during a run is handled when the run ends
        using PeriodicTimer timer = new(UploadConstants.PartialUploadCleanupInterval, timeProvider);
        try
        {
            do
            {
                DeleteAbandonedUploads();
            }
            while (await timer.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // The app is stopping
        }
    }

    // Catches every error, because an exception leaving ExecuteAsync would stop the whole application
    private void DeleteAbandonedUploads()
    {
        try
        {
            string? baseFileDirectory = configuration.GetValue<string>(ConfigurationKeys.BaseFileDirectoryKey);
            if (string.IsNullOrWhiteSpace(baseFileDirectory) || !Directory.Exists(baseFileDirectory))
            {
                logger.LogWarning("The base file directory '{BaseFileDirectory}' doesn't exist, so no partial uploads were cleaned up.", baseFileDirectory);
                return;
            }

            DateTime lastWriteBeforeUtc = (timeProvider.GetUtcNow() - UploadConstants.AbandonedPartialUploadAge).UtcDateTime;
            _ = FileUploadTools.DeleteAbandonedPartialUploads(logger, baseFileDirectory, lastWriteBeforeUtc);
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "An error occurred while deleting abandoned partial uploads.");
        }
    }
}
