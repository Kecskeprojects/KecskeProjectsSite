namespace Backend.Interface.SystemServices;

/// <summary>
/// ffmpeg and ffprobe, behind an interface so the tests never start a process
/// </summary>
public interface IMediaToolService
{
    /// <summary>
    /// Whether the configuration names a folder that holds both
    /// </summary>
    bool IsAvailable { get; }

    /// <returns>What ffprobe writes</returns>
    /// <exception cref="InvalidOperationException">If it isn't available or fails</exception>
    /// <exception cref="TimeoutException">If it takes longer than MediaConstants.ToolTimeout</exception>
    Task<string> RunFfprobeAsync(IEnumerable<string> arguments, CancellationToken cancellationToken);

    /// <exception cref="InvalidOperationException">If it isn't available or fails</exception>
    /// <exception cref="TimeoutException">If it takes longer than MediaConstants.ToolTimeout</exception>
    Task RunFfmpegAsync(IEnumerable<string> arguments, CancellationToken cancellationToken);
}
