using Backend.Constants;
using Backend.Tools;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Constants;
using DatabaseORM.Interface.Service;

namespace Backend.BackgroundServices;

// Deletes abandoned partial uploads in the categories, at startup and then every hour. The base file directory can belong to
// other programs too, whose hidden .partial files aren't the site's to delete
public class PartialUploadCleanupService(
    IServiceScopeFactory scopeFactory,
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
                await DeleteAbandonedUploadsAsync();
            }
            while (await timer.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // The app is stopping
        }
    }

    // Catches every error, because an exception leaving ExecuteAsync would stop the whole application
    private async Task DeleteAbandonedUploadsAsync()
    {
        try
        {
            string? baseFileDirectory = configuration.GetValue<string>(ConfigurationKeys.BaseFileDirectoryKey);
            if (string.IsNullOrWhiteSpace(baseFileDirectory) || !Directory.Exists(baseFileDirectory))
            {
                logger.LogWarning("The base file directory '{BaseFileDirectory}' doesn't exist, so no partial uploads were cleaned up.", baseFileDirectory);
                return;
            }

            // The scope disposes the DbContext it created, which has an async Dispose
            await using AsyncServiceScope scope = scopeFactory.CreateAsyncScope();
            IFileDirectoryService fileDirectoryService = scope.ServiceProvider.GetRequiredService<IFileDirectoryService>();
            List<FileDirectoryResource> rows = await fileDirectoryService.GetFileDirectoriesAsync();
            IEnumerable<string> categoryPaths = rows.Select(row => row.Path).Where(FileAccessTools.IsCategory);

            DateTime lastWriteBeforeUtc = (timeProvider.GetUtcNow() - UploadConstants.AbandonedPartialUploadAge).UtcDateTime;
            foreach (string categoryFileDirectory in categoryPaths.Select(path => Path.Combine(baseFileDirectory, path)).Where(Directory.Exists))
            {
                _ = FileUploadTools.DeleteAbandonedPartialUploads(logger, categoryFileDirectory, lastWriteBeforeUtc);
            }
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "An error occurred while deleting abandoned partial uploads.");
        }
    }
}
