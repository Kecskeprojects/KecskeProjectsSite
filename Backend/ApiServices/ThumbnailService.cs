using Backend.Communication.Internal;
using Backend.Constants;
using Backend.Interface.SystemServices;
using Backend.Tools;
using DatabaseORM.Constants;
using System.Collections.Concurrent;
using System.Text.Json;

namespace Backend.ApiServices;

// Makes the thumbnails of videos and pictures, and reads their media facts, into the hidden thumbnail folder, which has the
// same folders as the base file directory: Videos\a.mp4's are .thumbnails\Videos\a.mp4.jpg and a.mp4.json
public sealed class ThumbnailService(
    ILogger<ThumbnailService> logger,
    IConfiguration configuration,
    IMediaToolService mediaToolService
    ) : IDisposable
{
    // By the file's path, whose case Windows ignores
    private readonly ConcurrentDictionary<string, MediaFacts> knownFacts = new(StringComparer.OrdinalIgnoreCase);
    // One thumbnail is made at a time, to spare the drive
    private readonly SemaphoreSlim thumbnailLock = new(1, 1);
    private string? baseFileDirectoryPath;

    public bool CanMakeThumbnail(FileInfo file)
    {
        return mediaToolService.IsAvailable
            && MediaTools.HasThumbnail(file.Extension)
            && file.Name.Length <= MediaConstants.MaxThumbnailFileNameLength;
    }

    /// <summary>
    /// What is known of a file without making anything
    /// </summary>
    /// <returns>Null until its thumbnail was asked for, also after it changed, and for a file that can't have one</returns>
    public MediaFacts? GetFacts(FileInfo file)
    {
        return CanMakeThumbnail(file) ? ReadKnownFacts(file) : null;
    }

    /// <summary>
    /// Makes it first if it isn't made yet. A request that stops waiting for its turn makes nothing
    /// </summary>
    /// <returns>Its full path, or null if the file has none: it isn't a video or a picture, ffmpeg isn't available, or it failed on it</returns>
    public async Task<string?> GetThumbnailAsync(FileInfo file, CancellationToken cancellationToken)
    {
        if (!CanMakeThumbnail(file))
        {
            return null;
        }

        if (!IsJobDone(file))
        {
            await thumbnailLock.WaitAsync(cancellationToken);
            try
            {
                // Another request may have made it meanwhile
                if (!IsJobDone(file))
                {
                    await MakeAsync(file);
                }
            }
            finally
            {
                _ = thumbnailLock.Release();
            }
        }

        return ReadKnownFacts(file) is { HasThumbnail: true } ? GetThumbnailPath(file) : null;
    }

    public void Dispose()
    {
        thumbnailLock.Dispose();
    }

    // Looked up once, as a listing asks for every file
    private string GetBaseFileDirectoryPath()
    {
        return baseFileDirectoryPath ??= FileTools.GetFullBaseFileDirectoryPath(configuration.GetValue<string>(ConfigurationKeys.BaseFileDirectoryKey));
    }

    private string GetThumbnailDirectoryPath()
    {
        return Path.Join(GetBaseFileDirectoryPath(), MediaConstants.ThumbnailDirectoryName);
    }

    private string GetThumbnailPath(FileInfo file)
    {
        return GetPathInThumbnailDirectory(file, MediaConstants.ThumbnailExtension);
    }

    // After the file's whole name, so a.mp4 and a.mkv don't share theirs
    private string GetPathInThumbnailDirectory(FileInfo file, string addedExtension)
    {
        return Path.Join(GetThumbnailDirectoryPath(), Path.GetRelativePath(GetBaseFileDirectoryPath(), file.FullName)) + addedExtension;
    }

    // Not if the thumbnail was deleted by hand since: then it is made again
    private bool IsJobDone(FileInfo file)
    {
        return ReadKnownFacts(file) is MediaFacts facts && (!facts.HasThumbnail || File.Exists(GetThumbnailPath(file)));
    }

    // Null if the job hasn't run since the file last changed
    private MediaFacts? ReadKnownFacts(FileInfo file)
    {
        MediaFacts? facts = ReadLastFacts(file);
        return facts?.LastWriteTimeUtc == file.LastWriteTimeUtc ? facts : null;
    }

    // Kept in memory once read; null if no job has run, or its facts file can't be read, which the next job writes again
    private MediaFacts? ReadLastFacts(FileInfo file)
    {
        if (knownFacts.TryGetValue(file.FullName, out MediaFacts? facts))
        {
            return facts;
        }

        string factsPath = GetPathInThumbnailDirectory(file, MediaConstants.MediaFactsExtension);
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
            knownFacts[file.FullName] = facts;
        }

        return facts;
    }

    // A file ffmpeg can't read is remembered by a facts file without a thumbnail. Any other error is the request's to report
    private async Task MakeAsync(FileInfo file)
    {
        string factsPath = GetPathInThumbnailDirectory(file, MediaConstants.MediaFactsExtension);
        FileTools.CreateHiddenDirectory(GetThumbnailDirectoryPath());
        _ = Directory.CreateDirectory(Path.GetDirectoryName(factsPath)!);

        MediaFacts facts = await ReadFactsAsync(file);
        facts.LastWriteTimeUtc = file.LastWriteTimeUtc;
        facts.HasThumbnail = await MakeThumbnailAsync(file, facts.LengthInSeconds);

        // Last, as it says the job is done
        await File.WriteAllTextAsync(factsPath, JsonSerializer.Serialize(facts));
        knownFacts[file.FullName] = facts;
    }

    // Without facts, ffmpeg still tries the first frame
    private async Task<MediaFacts> ReadFactsAsync(FileInfo file)
    {
        try
        {
            string probe = await mediaToolService.RunFfprobeAsync(FfprobeTools.ProbeArguments(file.FullName));
            return FfprobeTools.ReadFacts(probe, MediaTools.IsVideo(file.Extension));
        }
        catch (Exception exception)
        {
            logger.LogWarning(exception, "ffprobe couldn't read '{FilePath}'.", file.FullName);
            return new MediaFacts();
        }
    }

    // Written under another name first, so a half-written one is never served
    private async Task<bool> MakeThumbnailAsync(FileInfo file, double? videoLengthInSeconds)
    {
        string unfinishedPath = GetPathInThumbnailDirectory(file, MediaConstants.UnfinishedThumbnailExtension);
        try
        {
            await mediaToolService.RunFfmpegAsync(MediaTools.ThumbnailArguments(file.FullName, videoLengthInSeconds, unfinishedPath));
        }
        catch (Exception exception)
        {
            logger.LogWarning(exception, "ffmpeg couldn't make a thumbnail of '{FilePath}'.", file.FullName);
            File.Delete(unfinishedPath);
            return false;
        }

        // ffmpeg exits without an error when it finds no frame to write
        if (new FileInfo(unfinishedPath) is { Exists: true, Length: > 0 })
        {
            File.Move(unfinishedPath, GetThumbnailPath(file), true);
            return true;
        }

        File.Delete(unfinishedPath);
        logger.LogWarning("ffmpeg wrote no thumbnail of '{FilePath}'.", file.FullName);
        return false;
    }
}
