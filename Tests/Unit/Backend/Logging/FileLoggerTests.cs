using Backend.Communication.Internal;
using Backend.Logging;
using Microsoft.Extensions.Logging;

namespace Tests.Unit.Backend.Logging;

public class FileLoggerTests
{
    [Fact]
    public void Log_Entry_GoesIntoTheStorageWithItsCategoryAndException()
    {
        FileLoggerLogStorage storage = new();
        FileLogger logger = new("Category", storage);
        InvalidOperationException exception = new("The cause");

        logger.LogWarning(exception, "Something went wrong");

        Assert.True(storage.TryRead(out Log? log));
        Assert.Equal(LogLevel.Warning, log.Level);
        Assert.Contains("Something went wrong", log.Content);
        Assert.Contains("in 'Category'", log.Content);
        Assert.Contains("The cause", log.Content);
        Assert.False(storage.TryRead(out _));
    }
}
