using Backend.BackgroundServices;
using Backend.Communication.Internal;
using Backend.Logging;
using DatabaseORM.Constants;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Time.Testing;
using Tests.Common.Tools;

namespace Tests.Unit.Backend.BackgroundServices;

// The writer runs as it does in the app, from StartAsync to StopAsync, with a log folder that doesn't exist yet and a clock
// the test moves (the file's date is the UTC day). The writer waits between tries on that clock, so a wait ends only when
// the test moves it on: every wait for the file below moves it by one try's delay per round
public sealed class FileLoggerBackgroundServiceTests : IAsyncDisposable
{
    private readonly TemporaryDirectory directory = new();
    private readonly FileLoggerLogStorage storage = new();
    private readonly FakeTimeProvider clock = new(new DateTimeOffset(2026, 11, 27, 23, 0, 0, TimeSpan.Zero));
    private readonly string logFolder;
    private readonly FileLoggerBackgroundService service;

    public FileLoggerBackgroundServiceTests()
    {
        logFolder = directory.PathOf("logs", "backend");
        IConfiguration configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { [ConfigurationKeys.LogPathKey] = logFolder })
            .Build();
        service = new FileLoggerBackgroundService(configuration, storage, clock);
    }

    public async ValueTask DisposeAsync()
    {
        await service.StopAsync(CancellationToken.None);
        service.Dispose();
        directory.Dispose();
    }

    [Fact]
    public async Task Entries_AreAppendedToTheDaysFileInOrder()
    {
        await service.StartAsync(TestContext.Current.CancellationToken);

        storage.AddLog(Entry("First entry"));
        storage.AddLog(Entry("Second entry"));
        string text = await WaitForTextAsync(DayFile("2026-11-27"), "Second entry");

        Assert.True(text.IndexOf("First entry", StringComparison.Ordinal) < text.IndexOf("Second entry", StringComparison.Ordinal));
    }

    [Fact]
    public async Task EntriesAfterMidnightUtc_GoIntoANewFile()
    {
        await service.StartAsync(TestContext.Current.CancellationToken);
        storage.AddLog(Entry("Before midnight"));
        _ = await WaitForTextAsync(DayFile("2026-11-27"), "Before midnight");

        clock.Advance(TimeSpan.FromHours(2));
        storage.AddLog(Entry("After midnight"));
        _ = await WaitForTextAsync(DayFile("2026-11-28"), "After midnight");

        Assert.DoesNotContain("After midnight", ReadShared(DayFile("2026-11-27")));
    }

    // An entry that can't be written after three tries is dropped and counted, and the count goes in with the next entry.
    // Queueing the failure as a log entry, as the writer used to, failed again on a disk that stayed unwritable and grew
    // the queue without end
    [Fact]
    public async Task EntryThatCantBeWritten_IsDroppedAndCountedWithTheNextEntry()
    {
        _ = Directory.CreateDirectory(logFolder);
        string file = DayFile("2026-11-27");
        await File.WriteAllTextAsync(file, "", TestContext.Current.CancellationToken);
        File.SetAttributes(file, FileAttributes.ReadOnly);
        await service.StartAsync(TestContext.Current.CancellationToken);

        storage.AddLog(Entry("Lost entry"));
        // The two waits between the three tries end as the clock moves; a second of real time leaves the writer room for
        // all three before the file becomes writable again
        await MoveTheClockForAsync(TimeSpan.FromSeconds(1));
        File.SetAttributes(file, FileAttributes.Normal);
        storage.AddLog(Entry("Next entry"));
        string text = await WaitForTextAsync(file, "Next entry");

        Assert.Contains("Log entries that could not be written before this one: 1", text);
        Assert.DoesNotContain("Lost entry", text);
        Assert.False(storage.TryRead(out _));
    }

    // Under IIS the current folder is IIS's own (inetsrv), so a relative LogPath, and the default "log", go under the
    // app's folder instead
    [Theory]
    [InlineData("relative-test-logs")]
    [InlineData(null)]
    public async Task LogPath_RelativeOrMissing_IsUnderTheAppFolder(string? logPath)
    {
        string expectedFolder = Path.Combine(AppContext.BaseDirectory, logPath ?? "log");
        string expectedFile = Path.Combine(expectedFolder, "Backend-Log-2026-11-27.txt");
        bool folderExisted = Directory.Exists(expectedFolder);
        IConfiguration configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { [ConfigurationKeys.LogPathKey] = logPath })
            .Build();
        using FileLoggerBackgroundService serviceWithThatPath = new(configuration, storage, clock);

        try
        {
            await serviceWithThatPath.StartAsync(TestContext.Current.CancellationToken);
            storage.AddLog(Entry("Entry in the app folder"));

            _ = await WaitForTextAsync(expectedFile, "Entry in the app folder");
        }
        finally
        {
            await serviceWithThatPath.StopAsync(CancellationToken.None);
            if (folderExisted)
            {
                File.Delete(expectedFile);
            }
            else if (Directory.Exists(expectedFolder))
            {
                Directory.Delete(expectedFolder, recursive: true);
            }
        }
    }

    private static Log Entry(string message)
    {
        return new Log(LogLevel.Warning, message, null, null);
    }

    private string DayFile(string day)
    {
        return Path.Combine(logFolder, $"Backend-Log-{day}.txt");
    }

    // The writer appends while the test reads, so the file is shared for writing too
    private static string ReadShared(string path)
    {
        using FileStream stream = new(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite);
        using StreamReader reader = new(stream);
        return reader.ReadToEnd();
    }

    // Waits up to 5 seconds of real time for the text to reach the file, moving the clock on meanwhile, so a write that
    // fails for a moment (a virus scanner holding the new file) is tried again as in the app. 23:00 plus the 25 seconds
    // the clock moves at most stays on the same UTC day
    private async Task<string> WaitForTextAsync(string path, string expected)
    {
        for (int attempt = 0; attempt < 250; attempt++)
        {
            if (File.Exists(path))
            {
                string text = ReadShared(path);
                if (text.Contains(expected, StringComparison.Ordinal))
                {
                    return text;
                }
            }

            await MoveTheClockForAsync(TimeSpan.FromMilliseconds(20));
        }

        Assert.Fail($"'{expected}' didn't reach {path} within 5 seconds.");
        return "";
    }

    // Moves the clock on by one try's delay every 20 ms of real time, for the given real time
    private async Task MoveTheClockForAsync(TimeSpan realTime)
    {
        for (TimeSpan waited = TimeSpan.Zero; waited < realTime; waited += TimeSpan.FromMilliseconds(20))
        {
            clock.Advance(FileLoggerBackgroundService.RetryDelay);
            await Task.Delay(20, TestContext.Current.CancellationToken);
        }
    }
}
