using Backend.Communication.Internal;
using Backend.Constants;
using Backend.Interface.SystemServices;
using Backend.Tools;
using DatabaseORM.Constants;
using System.Collections.Concurrent;
using System.Text.Json;

namespace Backend.ApiServices;

// Makes the thumbnails of videos and pictures, and reads their media facts, into the hidden thumbnail folder. Each file's job
// runs once however many ask for it, MaxRunningThumbnailJobs at a time, and one a request stops waiting for still finishes
public sealed class ThumbnailService(
    ILogger<ThumbnailService> logger,
    IConfiguration configuration,
    IMediaToolService mediaToolService,
    IHostApplicationLifetime lifetime
    ) : IDisposable
{
    private const string ThumbnailExtension = ".jpg";
    private const string FactsExtension = ".json";
    private const string UnfinishedExtension = ".tmp";

    // By the cache path, which the extensions above complete
    private readonly ConcurrentDictionary<string, Lazy<Task>> jobs = new();
    private readonly SemaphoreSlim runningJobs = new(MediaConstants.MaxRunningThumbnailJobs);

    /// <summary>
    /// Makes it first if it isn't made yet
    /// </summary>
    /// <returns>Its full path, or null if the file has none: it isn't a video or a picture, ffmpeg isn't available, or it failed on it</returns>
    public async Task<string?> GetThumbnailAsync(FileInfo file, CancellationToken cancellationToken)
    {
        if (!mediaToolService.IsAvailable || !MediaTools.HasThumbnail(file.Extension))
        {
            return null;
        }

        string cachePath = Path.Combine(GetThumbnailDirectoryPath(), MediaTools.CacheName(file));
        if (!File.Exists(cachePath + FactsExtension))
        {
            Lazy<Task> job = jobs.GetOrAdd(cachePath, _ => new Lazy<Task>(() => MakeAsync(file, cachePath)));
            await job.Value.WaitAsync(cancellationToken);
        }

        string thumbnailPath = cachePath + ThumbnailExtension;
        return File.Exists(thumbnailPath) ? thumbnailPath : null;
    }

    public void Dispose()
    {
        runningJobs.Dispose();
    }

    private string GetThumbnailDirectoryPath()
    {
        string baseFileDirectory = FileTools.GetFullBaseFileDirectoryPath(configuration.GetValue<string>(ConfigurationKeys.BaseFileDirectoryKey));
        return Path.Combine(baseFileDirectory, MediaConstants.ThumbnailDirectoryName);
    }

    // Catches every error. A file ffmpeg can't read is remembered by a facts file without a thumbnail; a job that fails
    // otherwise, such as on a thumbnail folder it can't write, is logged and runs again on the next request
    private async Task MakeAsync(FileInfo file, string cachePath)
    {
        CancellationToken stopping = lifetime.ApplicationStopping;
        try
        {
            await runningJobs.WaitAsync(stopping);
            try
            {
                // A request that came just before the last job ended started this one
                if (File.Exists(cachePath + FactsExtension))
                {
                    return;
                }

                CreateThumbnailDirectory(Path.GetDirectoryName(cachePath)!);
                MediaFacts facts = await ReadFactsAsync(file, stopping);
                await MakeThumbnailAsync(file, MediaTools.IsVideo(file.Extension) ? facts.LengthInSeconds : null, cachePath, stopping);

                // Last, as it says the job is done
                await File.WriteAllTextAsync(cachePath + FactsExtension, JsonSerializer.Serialize(facts), stopping);
            }
            finally
            {
                _ = runningJobs.Release();
            }
        }
        catch (OperationCanceledException) when (stopping.IsCancellationRequested)
        {
            // The app is stopping
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "An error occurred while making the thumbnail of '{FilePath}'.", file.FullName);
        }
        finally
        {
            _ = jobs.TryRemove(cachePath, out _);
        }
    }

    // Hidden, so it is never listed
    private static void CreateThumbnailDirectory(string path)
    {
        DirectoryInfo directory = new(path);
        if (!directory.Exists)
        {
            directory.Create();
            directory.Attributes |= FileAttributes.Hidden;
        }
    }

    // Without facts, ffmpeg still tries the first frame
    private async Task<MediaFacts> ReadFactsAsync(FileInfo file, CancellationToken cancellationToken)
    {
        try
        {
            return MediaTools.ReadFacts(await mediaToolService.RunFfprobeAsync(MediaTools.ProbeArguments(file.FullName), cancellationToken));
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            logger.LogWarning(exception, "ffprobe couldn't read '{FilePath}'.", file.FullName);
            return new MediaFacts();
        }
    }

    // Written under another name first, so a half-written one is never served
    private async Task MakeThumbnailAsync(FileInfo file, double? videoLengthInSeconds, string cachePath, CancellationToken cancellationToken)
    {
        string unfinishedPath = cachePath + UnfinishedExtension;
        try
        {
            await mediaToolService.RunFfmpegAsync(MediaTools.ThumbnailArguments(file.FullName, videoLengthInSeconds, unfinishedPath), cancellationToken);
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            logger.LogWarning(exception, "ffmpeg couldn't make a thumbnail of '{FilePath}'.", file.FullName);
            File.Delete(unfinishedPath);
            return;
        }

        // ffmpeg exits without an error when it finds no frame to write
        if (new FileInfo(unfinishedPath) is { Exists: true, Length: > 0 })
        {
            File.Move(unfinishedPath, cachePath + ThumbnailExtension, true);
        }
        else
        {
            File.Delete(unfinishedPath);
            logger.LogWarning("ffmpeg wrote no thumbnail of '{FilePath}'.", file.FullName);
        }
    }
}
