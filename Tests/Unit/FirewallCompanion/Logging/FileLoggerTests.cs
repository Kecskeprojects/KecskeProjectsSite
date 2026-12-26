using FirewallCompanion.Logging;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Time.Testing;
using Tests.Common.Tools;

namespace Tests.Unit.FirewallCompanion.Logging;

public sealed class FileLoggerTests : IDisposable
{
    private readonly TemporaryDirectory directory = new();
    private readonly FakeTimeProvider clock = new(new DateTimeOffset(2026, 12, 27, 23, 30, 0, TimeSpan.Zero));

    public void Dispose()
    {
        directory.Dispose();
    }

    [Fact]
    public void Log_EntriesOnTwoDays_AreAppendedToEachDaysFile()
    {
        using FileLogger logger = new(directory.PathOf("log"), clock);

        logger.LogInformation("The first");
        logger.LogError(new InvalidOperationException("The cause"), "The second");
        clock.Advance(TimeSpan.FromHours(1));
        logger.LogInformation("The third");

        string firstDay = File.ReadAllText(directory.PathOf("log", "Firewall-Companion-Log-2026-12-27.txt"));
        Assert.StartsWith("[2026-12-27 23:30:00] Information: The first\n[2026-12-27 23:30:00] Error: The second\n", firstDay);
        Assert.Contains("The cause", firstDay);
        Assert.Equal("[2026-12-28 00:30:00] Information: The third\n", File.ReadAllText(directory.PathOf("log", "Firewall-Companion-Log-2026-12-28.txt")));
    }

    [Fact]
    public void Log_FileThatCannotBeWritten_DoesNotThrow()
    {
        _ = directory.CreateFile(FileAttributes.Normal, DateTime.UtcNow, "log");
        using FileLogger logger = new(directory.PathOf("log"), clock);

        logger.LogInformation("Lost");
    }
}
