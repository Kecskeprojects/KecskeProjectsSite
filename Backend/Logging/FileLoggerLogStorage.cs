using Backend.Communication.Internal;
using System.Diagnostics.CodeAnalysis;
using System.Threading.Channels;

namespace Backend.Logging;

// The queue between the loggers, which add entries on whatever thread logs, and FileLoggerBackgroundService, which writes
// them to the log file. A DI singleton, so the loggers and the writer share one, and a test can have one of its own
public sealed class FileLoggerLogStorage
{
    private readonly Channel<Log> logs = Channel.CreateUnbounded<Log>(new UnboundedChannelOptions { SingleReader = true });

    // Never throws, so logging can't fail the code that logs
    public void AddLog(Log log)
    {
        _ = logs.Writer.TryWrite(log);
    }

    // Waits for entries until the token is cancelled
    public IAsyncEnumerable<Log> ReadAllAsync(CancellationToken cancellationToken)
    {
        return logs.Reader.ReadAllAsync(cancellationToken);
    }

    // The next waiting entry, without waiting for one
    public bool TryRead([MaybeNullWhen(false)] out Log log)
    {
        return logs.Reader.TryRead(out log);
    }
}
