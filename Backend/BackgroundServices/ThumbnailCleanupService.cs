using Backend.ApiServices;
using Backend.Constants;
using Backend.Tools;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Constants;
using DatabaseORM.Interface.Service;

namespace Backend.BackgroundServices;

// Deletes the thumbnails and media facts of files that are gone or changed, at startup and then every day
public class ThumbnailCleanupService(
    IServiceScopeFactory scopeFactory,
    ILogger<ThumbnailCleanupService> logger,
    IConfiguration configuration,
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
                await DeleteOrphansAsync();
            }
            while (await timer.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // The app is stopping
        }
    }

    // Catches every error, because an exception leaving ExecuteAsync would stop the whole application
    private async Task DeleteOrphansAsync()
    {
        try
        {
            string? baseFileDirectory = configuration.GetValue<string>(ConfigurationKeys.BaseFileDirectoryKey);
            if (string.IsNullOrWhiteSpace(baseFileDirectory) || !Directory.Exists(baseFileDirectory))
            {
                logger.LogWarning("The base file directory '{BaseFileDirectory}' doesn't exist, so no thumbnails were cleaned up.", baseFileDirectory);
                return;
            }

            // The scope disposes the DbContext it created, which has an async Dispose
            await using AsyncServiceScope scope = scopeFactory.CreateAsyncScope();
            IFileDirectoryService fileDirectoryService = scope.ServiceProvider.GetRequiredService<IFileDirectoryService>();
            List<FileDirectoryResource> rows = await fileDirectoryService.GetFileDirectoriesAsync();
            List<string> categoryPaths = rows
                .Select(row => row.Path)
                .Where(FileAccessTools.IsCategory)
                .Select(path => Path.Combine(baseFileDirectory, path))
                .Where(Directory.Exists)
                .ToList();

            // Without any, every thumbnail would look like one of a file that is gone
            if (categoryPaths.Count == 0)
            {
                logger.LogWarning("No category's file directory exists, so no thumbnails were cleaned up.");
                return;
            }

            DateTime lastWriteBeforeUtc = (timeProvider.GetUtcNow() - MediaConstants.OrphanedThumbnailAge).UtcDateTime;
            int deletedCount = thumbnailService.DeleteOrphans(categoryPaths, lastWriteBeforeUtc);
            if (deletedCount > 0)
            {
                logger.LogInformation("Deleted {Count} thumbnail files of files that are gone or changed.", deletedCount);
            }
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "An error occurred while cleaning up the thumbnails.");
        }
    }
}
