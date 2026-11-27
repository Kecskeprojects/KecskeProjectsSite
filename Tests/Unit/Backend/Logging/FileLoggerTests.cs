using Backend.Communication.Internal;
using Backend.Logging;
using Microsoft.Extensions.Logging;

namespace Tests.Unit.Backend.Logging;

// Logging:FileLogger:MinLogLevel decides which entries reach the log file (Warning when it isn't set), and EventId, when
// it isn't 0, keeps only the entries of that event
public class FileLoggerTests
{
    private readonly FileLoggerLogStorage storage = new();

    [Theory]
    [InlineData("Warning", LogLevel.Information, false)]
    [InlineData("Warning", LogLevel.Warning, true)]
    [InlineData("Warning", LogLevel.Critical, true)]
    [InlineData("Information", LogLevel.Debug, false)]
    [InlineData("Information", LogLevel.Information, true)]
    [InlineData("Trace", LogLevel.Trace, true)]
    [InlineData("error", LogLevel.Warning, false)]
    [InlineData("error", LogLevel.Error, true)]
    public void IsEnabled_LevelAgainstTheMinimum_IsTrueFromTheMinimumUp(string minLogLevel, LogLevel level, bool expected)
    {
        Assert.Equal(expected, LoggerWith(new FileLoggerConfiguration { MinLogLevel = minLogLevel }).IsEnabled(level));
    }

    [Fact]
    public void IsEnabled_MinimumNotConfigured_StartsAtWarning()
    {
        FileLogger logger = LoggerWith(new FileLoggerConfiguration());

        Assert.False(logger.IsEnabled(LogLevel.Information));
        Assert.True(logger.IsEnabled(LogLevel.Warning));
    }

    // A typo used to make every log call throw, and with it every request that logs
    [Theory]
    [InlineData("Verbose")]
    [InlineData("Warn")]
    [InlineData("")]
    [InlineData("42")]
    public void IsEnabled_UnknownMinimum_FallsBackToWarning(string minLogLevel)
    {
        FileLogger logger = LoggerWith(new FileLoggerConfiguration { MinLogLevel = minLogLevel });

        Assert.False(logger.IsEnabled(LogLevel.Information));
        Assert.True(logger.IsEnabled(LogLevel.Warning));
    }

    // A changed setting applies without a restart, because the logger asks for the current configuration each time
    [Fact]
    public void IsEnabled_ConfigurationChanged_UsesTheNewMinimum()
    {
        FileLoggerConfiguration configuration = new() { MinLogLevel = "Warning" };
        FileLogger logger = new("Category", () => configuration, storage);
        Assert.False(logger.IsEnabled(LogLevel.Information));

        configuration = new FileLoggerConfiguration { MinLogLevel = "Information" };

        Assert.True(logger.IsEnabled(LogLevel.Information));
    }

    [Fact]
    public void Log_EntryAtTheMinimum_GoesIntoTheStorageWithItsCategoryAndException()
    {
        FileLogger logger = LoggerWith(new FileLoggerConfiguration());
        InvalidOperationException exception = new("The cause");

        logger.LogWarning(exception, "Something went wrong");

        Assert.True(storage.TryRead(out Log? log));
        Assert.Equal(LogLevel.Warning, log.Level);
        Assert.Contains("Something went wrong", log.Content);
        Assert.Contains("in 'Category'", log.Content);
        Assert.Contains("The cause", log.Content);
        Assert.False(storage.TryRead(out _));
    }

    [Fact]
    public void Log_EntryBelowTheMinimum_IsLeftOut()
    {
        LoggerWith(new FileLoggerConfiguration()).LogInformation("Routine work");

        Assert.False(storage.TryRead(out _));
    }

    [Fact]
    public void Log_EventIdSet_KeepsOnlyThatEventsEntries()
    {
        FileLogger logger = LoggerWith(new FileLoggerConfiguration { EventId = 5 });

        logger.LogWarning(new EventId(5), "Wanted");
        logger.LogWarning(new EventId(6), "Other event");
        logger.LogWarning("No event");

        Assert.True(storage.TryRead(out Log? log));
        Assert.Contains("Wanted", log.Content);
        Assert.False(storage.TryRead(out _));
    }

    [Fact]
    public void Log_EventIdZero_KeepsEveryEntry()
    {
        FileLogger logger = LoggerWith(new FileLoggerConfiguration { EventId = 0 });

        logger.LogWarning(new EventId(5), "First");
        logger.LogWarning(new EventId(6), "Second");
        logger.LogWarning("Third");

        Assert.Equal(3, Drain().Count);
    }

    private FileLogger LoggerWith(FileLoggerConfiguration configuration)
    {
        return new FileLogger("Category", () => configuration, storage);
    }

    private List<Log> Drain()
    {
        List<Log> logs = [];
        while (storage.TryRead(out Log? log))
        {
            logs.Add(log);
        }

        return logs;
    }
}
