namespace Backend.Interface.SystemServices;

// An interface, so the tests never start a process
public interface IMediaToolService
{
    bool IsAvailable { get; }

    Task<string> RunFfprobeAsync(IEnumerable<string> arguments);

    Task RunFfmpegAsync(IEnumerable<string> arguments);
}
