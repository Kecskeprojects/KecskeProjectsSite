using Backend.Communication.Internal;
using Backend.Logging;
using Microsoft.Extensions.Logging;

namespace Tests.Unit.Backend.Logging;

// Logging:FileLogger:MinLogLevel decides which entries reach the log file (Warning when it isn't set)
public class FileLoggerTests
{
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
        FileLogger logger = new("Category", () => new FileLoggerConfiguration { MinLogLevel = minLogLevel });

        Assert.Equal(expected, logger.IsEnabled(level));
    }

    [Fact]
    public void IsEnabled_MinimumNotConfigured_StartsAtWarning()
    {
        FileLogger logger = new("Category", () => new FileLoggerConfiguration());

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
        FileLogger logger = new("Category", () => new FileLoggerConfiguration { MinLogLevel = minLogLevel });

        Assert.False(logger.IsEnabled(LogLevel.Information));
        Assert.True(logger.IsEnabled(LogLevel.Warning));
    }

    // A changed setting applies without a restart, because the logger asks for the current configuration each time
    [Fact]
    public void IsEnabled_ConfigurationChanged_UsesTheNewMinimum()
    {
        FileLoggerConfiguration configuration = new() { MinLogLevel = "Warning" };
        FileLogger logger = new("Category", () => configuration);
        Assert.False(logger.IsEnabled(LogLevel.Information));

        configuration = new FileLoggerConfiguration { MinLogLevel = "Information" };

        Assert.True(logger.IsEnabled(LogLevel.Information));
    }
}
