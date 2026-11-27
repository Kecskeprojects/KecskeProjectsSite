using Backend.Communication.Internal;
using Backend.Logging;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using NSubstitute;

namespace Tests.Unit.Backend.Logging;

// The provider follows the Logging:FileLogger settings as they change, and reports an unknown MinLogLevel once per load
public sealed class FileLoggerProviderTests : IDisposable
{
    private readonly FileLoggerLogStorage storage = new();
    private readonly IOptionsMonitor<FileLoggerConfiguration> settings = Substitute.For<IOptionsMonitor<FileLoggerConfiguration>>();
    private Action<FileLoggerConfiguration, string?>? onChange;
    private FileLoggerProvider? provider;

    public FileLoggerProviderTests()
    {
        _ = settings.OnChange(Arg.Do<Action<FileLoggerConfiguration, string?>>(listener => onChange = listener))
            .Returns(Substitute.For<IDisposable>());
    }

    public void Dispose()
    {
        provider?.Dispose();
    }

    [Fact]
    public void Constructor_UnknownMinLogLevel_ReportsItOnceAsAWarning()
    {
        StartWith(new FileLoggerConfiguration { MinLogLevel = "Warnig" });

        Log report = Assert.Single(Drain());
        Assert.Equal(LogLevel.Warning, report.Level);
        Assert.Contains("'Warnig' is not a log level, so Warning is used", report.Content);
    }

    [Fact]
    public void Constructor_KnownMinLogLevel_ReportsNothing()
    {
        StartWith(new FileLoggerConfiguration { MinLogLevel = "Information" });

        Assert.Empty(Drain());
    }

    [Fact]
    public void SettingsChange_NewMinimum_AppliesToTheLoggersAlreadyCreated()
    {
        StartWith(new FileLoggerConfiguration { MinLogLevel = "Warning" });
        ILogger logger = provider!.CreateLogger("Category");
        Assert.False(logger.IsEnabled(LogLevel.Information));

        onChange!(new FileLoggerConfiguration { MinLogLevel = "Information" }, null);

        Assert.True(logger.IsEnabled(LogLevel.Information));
    }

    [Fact]
    public void SettingsChange_UnknownMinLogLevel_ReportsIt()
    {
        StartWith(new FileLoggerConfiguration());

        onChange!(new FileLoggerConfiguration { MinLogLevel = "Debugging" }, null);

        Assert.Contains("'Debugging' is not a log level", Assert.Single(Drain()).Content);
    }

    [Fact]
    public void CreateLogger_SameCategoryInAnotherCase_ReturnsTheSameLogger()
    {
        StartWith(new FileLoggerConfiguration());

        Assert.Same(provider!.CreateLogger("Backend.Program"), provider.CreateLogger("backend.program"));
    }

    private void StartWith(FileLoggerConfiguration configuration)
    {
        _ = settings.CurrentValue.Returns(configuration);
        provider = new FileLoggerProvider(settings, storage);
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
