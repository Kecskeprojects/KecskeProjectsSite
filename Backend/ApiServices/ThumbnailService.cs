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
    private readonly ConcurrentDictionary<string, MediaFacts> knownFacts = new();
    private readonly SemaphoreSlim runningJobs = new(MediaConstants.MaxRunningThumbnailJobs);
    private string? thumbnailDirectoryPath;

    public bool CanMakeThumbnail(FileInfo file)
    {
        return mediaToolService.IsAvailable && MediaTools.HasThumbnail(file.Extension);
    }

    /// <summary>
    /// What is known of a file without making anything
    /// </summary>
    /// <returns>Null until its thumbnail was asked for, and for a file that can't have one</returns>
    public MediaFacts? GetFacts(FileInfo file)
    {
        return CanMakeThumbnail(file) ? ReadKnownFacts(GetCachePath(file)) : null;
    }

    /// <summary>
    /// Makes it first if it isn't made yet
    /// </summary>
    /// <returns>Its full path, or null if the file has none: it isn't a video or a picture, ffmpeg isn't available, or it failed on it</returns>
    public async Task<string?> GetThumbnailAsync(FileInfo file, CancellationToken cancellationToken)
    {
        if (!CanMakeThumbnail(file))
        {
            return null;
        }

        string cachePath = GetCachePath(file);
        if (ReadKnownFacts(cachePath) is null)
        {
            Lazy<Task> job = jobs.GetOrAdd(cachePath, _ => new Lazy<Task>(() => MakeAsync(file, cachePath)));
            await job.Value.WaitAsync(cancellationToken);
        }

        string thumbnailPath = cachePath + ThumbnailExtension;
        return File.Exists(thumbnailPath) ? thumbnailPath : null;
    }

    /// <summary>
    /// Deletes the thumbnails and facts of files that are gone or changed, and the unfinished thumbnails of stopped jobs, if
    /// they were last written before the given time
    /// </summary>
    /// <param name="categoryDirectoryPaths">The full paths of the categories, whose files may have thumbnails</param>
    /// <param name="lastWriteBeforeUtc">Younger ones a job may be writing, or belong to a file that changed during the walk</param>
    /// <returns>How many files it deleted</returns>
    public int DeleteOrphans(IEnumerable<string> categoryDirectoryPaths, DateTime lastWriteBeforeUtc)
    {
        DirectoryInfo thumbnailDirectory = new(GetThumbnailDirectoryPath());
        if (!thumbnailDirectory.Exists)
        {
            return 0;
        }

        // Skips the hidden files and file directories, as nothing in them is served
        EnumerationOptions everyVisibleFile = new() { RecurseSubdirectories = true, IgnoreInaccessible = true };
        HashSet<string> currentNames = categoryDirectoryPaths
            .SelectMany(path => new DirectoryInfo(path).EnumerateFiles("*", everyVisibleFile))
            .Where(file => MediaTools.HasThumbnail(file.Extension))
            .Select(MediaTools.CacheName)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        int deletedCount = 0;
        foreach (FileInfo entry in thumbnailDirectory.EnumerateFiles())
        {
            string cacheName = Path.GetFileNameWithoutExtension(entry.Name);
            if (entry.LastWriteTimeUtc >= lastWriteBeforeUtc || currentNames.Contains(cacheName))
            {
                continue;
            }

            try
            {
                entry.Delete();
                _ = knownFacts.TryRemove(Path.Combine(thumbnailDirectory.FullName, cacheName), out _);
                deletedCount++;
            }
            catch (IOException exception)
            {
                logger.LogWarning(exception, "'{Entry}' couldn't be deleted.", entry.FullName);
            }
        }

        return deletedCount;
    }

    public void Dispose()
    {
        runningJobs.Dispose();
    }

    // The base file directory is looked up once, as a listing asks for every file
    private string GetThumbnailDirectoryPath()
    {
        return thumbnailDirectoryPath ??= Path.Combine(
            FileTools.GetFullBaseFileDirectoryPath(configuration.GetValue<string>(ConfigurationKeys.BaseFileDirectoryKey)),
            MediaConstants.ThumbnailDirectoryName);
    }

    private string GetCachePath(FileInfo file)
    {
        return Path.Combine(GetThumbnailDirectoryPath(), MediaTools.CacheName(file));
    }

    // Kept in memory once read; null if the job hasn't run, or its file can't be read, which the next job writes again
    private MediaFacts? ReadKnownFacts(string cachePath)
    {
        if (knownFacts.TryGetValue(cachePath, out MediaFacts? facts))
        {
            return facts;
        }

        string factsPath = cachePath + FactsExtension;
        if (!File.Exists(factsPath))
        {
            return null;
        }

        try
        {
            facts = JsonSerializer.Deserialize<MediaFacts>(File.ReadAllText(factsPath));
        }
        catch (Exception exception) when (exception is JsonException or IOException)
        {
            logger.LogWarning(exception, "The media facts in '{FactsPath}' can't be read, so they are made again.", factsPath);
            return null;
        }

        if (facts is not null)
        {
            knownFacts[cachePath] = facts;
        }

        return facts;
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
                if (ReadKnownFacts(cachePath) is not null)
                {
                    return;
                }

                CreateThumbnailDirectory(Path.GetDirectoryName(cachePath)!);
                MediaFacts facts = await ReadFactsAsync(file, stopping);
                facts.HasThumbnail = await MakeThumbnailAsync(file, MediaTools.IsVideo(file.Extension) ? facts.LengthInSeconds : null, cachePath, stopping);

                // Last, as it says the job is done
                await File.WriteAllTextAsync(cachePath + FactsExtension, JsonSerializer.Serialize(facts), stopping);
                knownFacts[cachePath] = facts;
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
    private async Task<bool> MakeThumbnailAsync(FileInfo file, double? videoLengthInSeconds, string cachePath, CancellationToken cancellationToken)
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
            return false;
        }

        // ffmpeg exits without an error when it finds no frame to write
        if (new FileInfo(unfinishedPath) is { Exists: true, Length: > 0 })
        {
            File.Move(unfinishedPath, cachePath + ThumbnailExtension, true);
            return true;
        }

        File.Delete(unfinishedPath);
        logger.LogWarning("ffmpeg wrote no thumbnail of '{FilePath}'.", file.FullName);
        return false;
    }
}
