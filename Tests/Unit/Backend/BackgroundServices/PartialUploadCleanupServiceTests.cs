using Backend.BackgroundServices;
using Backend.Constants;
using DatabaseORM.Constants;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Time.Testing;
using Tests.Common.Tools;

namespace Tests.Unit.Backend.BackgroundServices;

// The service as the app runs it, from StartAsync to StopAsync, on a temp base file directory. The clock is a FakeTimeProvider,
// whose timer fires when the test moves it; a run's deletions show on the disk, so the tests wait for the files
public sealed class PartialUploadCleanupServiceTests : IAsyncDisposable
{
    private readonly TemporaryDirectory directory = new();
    private readonly FakeTimeProvider clock = new(new DateTimeOffset(2026, 11, 27, 12, 0, 0, TimeSpan.Zero));
    private PartialUploadCleanupService? service;

    private DateTime NowUtc => clock.GetUtcNow().UtcDateTime;

    public async ValueTask DisposeAsync()
    {
        if (service is not null)
        {
            await service.StopAsync(CancellationToken.None);
            service.Dispose();
        }

        directory.Dispose();
    }

    [Fact]
    public async Task StartAsync_PartialFileAbandonedLongEnough_IsDeletedAtOnce()
    {
        string partialFile = directory.CreateFile(FileAttributes.Normal, NowUtc - UploadConstants.AbandonedPartialUploadAge - TimeSpan.FromMinutes(1), ".uploads", "a.1.partial");

        await StartServiceAsync(directory.FullPath);

        await WaitUntilAsync(() => !File.Exists(partialFile), "the abandoned partial file to be deleted");
    }

    // The first run deletes the older file and keeps the younger one, which a later hourly run deletes once it is old enough
    [Fact]
    public async Task PartialFileThatBecomesAbandoned_IsDeletedByTheNextRunAfterThat()
    {
        string olderFile = directory.CreateFile(FileAttributes.Normal, NowUtc.AddDays(-2), ".uploads", "a.1.partial");
        string youngerFile = directory.CreateFile(FileAttributes.Normal, NowUtc.AddMinutes(-30), ".uploads", "b.1.partial");
        await StartServiceAsync(directory.FullPath);
        await WaitUntilAsync(() => !File.Exists(olderFile), "the first run");
        Assert.True(File.Exists(youngerFile));

        clock.Advance(UploadConstants.AbandonedPartialUploadAge);

        await WaitUntilAsync(() => !File.Exists(youngerFile), "a run after the younger file was abandoned long enough");
    }

    // A base file directory that is missing (a drive not mounted yet) is logged, and the next run looks again
    [Fact]
    public async Task BaseFileDirectoryMissingAtFirst_IsCleanedOnceItExists()
    {
        string baseFileDirectory = directory.PathOf("not-there-yet");
        await StartServiceAsync(baseFileDirectory);
        await Task.Delay(200, TestContext.Current.CancellationToken);

        string partialFile = directory.CreateFile(FileAttributes.Normal, NowUtc.AddDays(-2), "not-there-yet", ".uploads", "a.1.partial");
        clock.Advance(UploadConstants.PartialUploadCleanupInterval);

        await WaitUntilAsync(() => !File.Exists(partialFile), "the next run to delete the partial file");
    }

    private async Task StartServiceAsync(string baseFileDirectory)
    {
        IConfiguration configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { [ConfigurationKeys.BaseFileDirectoryKey] = baseFileDirectory })
            .Build();

        service = new PartialUploadCleanupService(NullLogger<PartialUploadCleanupService>.Instance, configuration, clock);
        await service.StartAsync(TestContext.Current.CancellationToken);
    }

    // A run happens on another thread after the timer fires
    private static async Task WaitUntilAsync(Func<bool> condition, string what)
    {
        for (int attempt = 0; attempt < 250 && !condition(); attempt++)
        {
            await Task.Delay(20, TestContext.Current.CancellationToken);
        }

        Assert.True(condition(), $"Waited 5 seconds for {what}.");
    }
}
