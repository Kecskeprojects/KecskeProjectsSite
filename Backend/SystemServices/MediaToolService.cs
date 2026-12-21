using Backend.Constants;
using Backend.Interface.SystemServices;
using DatabaseORM.Constants;
using System.Diagnostics;

namespace Backend.SystemServices;

// Runs ffmpeg and ffprobe from the folder the configuration names. Without one, there are no thumbnails or media facts
public class MediaToolService(ILogger<MediaToolService> logger, IConfiguration configuration, TimeProvider timeProvider) : IMediaToolService
{
    private readonly string? toolDirectory = FindToolDirectory(logger, configuration);

    public bool IsAvailable => toolDirectory is not null;

    public Task<string> RunFfprobeAsync(IEnumerable<string> arguments, CancellationToken cancellationToken)
    {
        return RunAsync(MediaConstants.FfprobeFileName, arguments, cancellationToken);
    }

    public async Task RunFfmpegAsync(IEnumerable<string> arguments, CancellationToken cancellationToken)
    {
        _ = await RunAsync(MediaConstants.FfmpegFileName, arguments, cancellationToken);
    }

    private static string? FindToolDirectory(ILogger logger, IConfiguration configuration)
    {
        string? directory = configuration.GetValue<string>(ConfigurationKeys.FfmpegDirectoryKey);
        if (string.IsNullOrWhiteSpace(directory))
        {
            logger.LogWarning("No ffmpeg folder is configured, so there are no thumbnails or media facts.");
            return null;
        }

        if (!File.Exists(Path.Combine(directory, MediaConstants.FfmpegFileName)) || !File.Exists(Path.Combine(directory, MediaConstants.FfprobeFileName)))
        {
            logger.LogWarning("'{Directory}' doesn't hold both {Ffmpeg} and {Ffprobe}, so there are no thumbnails or media facts.",
                directory, MediaConstants.FfmpegFileName, MediaConstants.FfprobeFileName);
            return null;
        }

        return directory;
    }

    // Returns what the tool writes, or throws with what it wrote about the error
    private async Task<string> RunAsync(string toolFileName, IEnumerable<string> arguments, CancellationToken cancellationToken)
    {
        if (toolDirectory is null)
        {
            throw new InvalidOperationException("ffmpeg and ffprobe aren't configured.");
        }

        ProcessStartInfo startInfo = new(Path.Combine(toolDirectory, toolFileName))
        {
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true
        };
        foreach (string argument in arguments)
        {
            startInfo.ArgumentList.Add(argument);
        }

        using CancellationTokenSource timeout = new(MediaConstants.ToolTimeout, timeProvider);
        using CancellationTokenSource stop = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken, timeout.Token);
        using Process process = Process.Start(startInfo) ?? throw new InvalidOperationException($"{toolFileName} didn't start.");

        // Both are read at once, or a tool that fills one waits for it forever
        Task<string> output = process.StandardOutput.ReadToEndAsync(stop.Token);
        Task<string> errors = process.StandardError.ReadToEndAsync(stop.Token);
        try
        {
            await process.WaitForExitAsync(stop.Token);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            process.Kill(true);
            throw new TimeoutException($"{toolFileName} took longer than {MediaConstants.ToolTimeout.TotalSeconds} seconds.");
        }
        catch (OperationCanceledException)
        {
            process.Kill(true);
            throw;
        }

        string result = await output;
        string error = await errors;
        return process.ExitCode == 0
            ? result
            : throw new InvalidOperationException($"{toolFileName} failed with exit code {process.ExitCode}: {error.Trim()}");
    }
}
