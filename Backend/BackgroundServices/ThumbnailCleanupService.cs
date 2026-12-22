using Backend.ApiServices;
using Backend.Constants;

namespace Backend.BackgroundServices;

// Deletes the thumbnails and media facts of files that are gone or changed, at startup and then every day
public class ThumbnailCleanupService(
    ILogger<ThumbnailCleanupService> logger,
    TimeProvider timeProvider,
    ThumbnailService thumbnailService
    ) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // A PeriodicTimer never overlaps runs: a tick that comes during a run is handled when the run ends
        using PeriodicTimer timer = new(MediaConstants.ThumbnailCleanupInterval, timeProvider);
        try
        {
            do
            {
                DeleteOrphans();
            }
            while (await timer.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // The app is stopping
        }
    }

    // Catches every error, because an exception leaving ExecuteAsync would stop the whole application
    private void DeleteOrphans()
    {
        try
        {
            int deletedCount = thumbnailService.DeleteOrphans();
            if (deletedCount > 0)
            {
                logger.LogInformation("Deleted the thumbnails of {Count} files that are gone or changed.", deletedCount);
            }
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "An error occurred while cleaning up the thumbnails.");
        }
    }
}
