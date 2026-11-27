using Backend.Communication.Internal;
using Microsoft.Extensions.Logging;

namespace Tests.Unit.Backend.Communication.Internal;

public class FileLoggerConfigurationTests
{
    [Theory]
    [InlineData("Information", LogLevel.Information)]
    [InlineData("error", LogLevel.Error)]
    [InlineData("CRITICAL", LogLevel.Critical)]
    [InlineData(" Warning ", LogLevel.Warning)]
    public void ParsedMinLogLevel_LevelName_IsThatLevel(string minLogLevel, LogLevel expected)
    {
        Assert.Equal(expected, new FileLoggerConfiguration { MinLogLevel = minLogLevel }.ParsedMinLogLevel);
    }

    // The loggers then use DefaultMinLogLevel, and the provider reports the value once
    [Theory]
    [InlineData("Verbose")]
    [InlineData("Warn")]
    [InlineData("")]
    [InlineData("42")]
    public void ParsedMinLogLevel_NoLevelsName_IsNull(string minLogLevel)
    {
        Assert.Null(new FileLoggerConfiguration { MinLogLevel = minLogLevel }.ParsedMinLogLevel);
    }

    [Fact]
    public void MinLogLevel_NotConfigured_IsTheDefault()
    {
        Assert.Equal(FileLoggerConfiguration.DefaultMinLogLevel, new FileLoggerConfiguration().ParsedMinLogLevel);
    }
}
