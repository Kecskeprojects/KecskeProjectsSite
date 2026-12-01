using Backend.Constants;
using Backend.Tools;
using DatabaseORM.Constants;

namespace Backend.BackgroundServices;

// Deletes the hidden partial files that failed or abandoned uploads leave under the base folder, which otherwise stay
// until the same name is uploaded again: once at startup, then every hour, each file once nobody has written to it for
// a day (UploadConstants). Since .NET 10 all of ExecuteAsync runs on a background thread, so the first scan of the
// folders doesn't hold up the app's startup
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
            string? baseDirectory = configuration.GetValue<string>(ConfigurationKeys.BaseFileDirectoryKey);
            if (string.IsNullOrWhiteSpace(baseDirectory) || !Directory.Exists(baseDirectory))
            {
                logger.LogWarning("The base file folder '{BaseDirectory}' doesn't exist, so no partial uploads were cleaned up.", baseDirectory);
                return;
            }

            DateTime lastWriteBeforeUtc = (timeProvider.GetUtcNow() - UploadConstants.AbandonedPartialUploadAge).UtcDateTime;
            _ = FileUploadTools.DeleteAbandonedPartialUploads(logger, baseDirectory, lastWriteBeforeUtc);
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "An error occurred while deleting abandoned partial uploads.");
        }
    }
}
