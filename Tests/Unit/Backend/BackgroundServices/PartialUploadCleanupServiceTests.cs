using Backend.BackgroundServices;
using Backend.Constants;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Constants;
using DatabaseORM.Interface.Service;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Time.Testing;
using NSubstitute;
using Tests.Common.Tools;

namespace Tests.Unit.Backend.BackgroundServices;

// The service as the app runs it, from StartAsync to StopAsync, on a temp base file directory with the category "Videos"; the
// category "Missing" isn't on the disk, and "Another program/Shared" has a row but no category above it. The clock is a FakeTimeProvider, whose timer fires when the test moves it; a run's
// deletions show on the disk, so the tests wait for the files
public sealed class PartialUploadCleanupServiceTests : IAsyncDisposable
{
    private readonly TemporaryDirectory directory = new();
    private readonly FakeTimeProvider clock = new(new DateTimeOffset(2026, 11, 27, 12, 0, 0, TimeSpan.Zero));
    private ServiceProvider? services;
    private PartialUploadCleanupService? service;

    private DateTime NowUtc => clock.GetUtcNow().UtcDateTime;

    public async ValueTask DisposeAsync()
    {
        if (service is not null)
        {
            await service.StopAsync(CancellationToken.None);
            service.Dispose();
        }

        if (services is not null)
        {
            await services.DisposeAsync();
        }

        directory.Dispose();
    }

    [Fact]
    public async Task StartAsync_PartialFileAbandonedLongEnough_IsDeletedAtOnce()
    {
        string partialFile = directory.CreateFile(FileAttributes.Hidden, NowUtc - UploadConstants.AbandonedPartialUploadAge - TimeSpan.FromMinutes(1), "Videos", "a.bin.partial");

        await StartServiceAsync(directory.FullPath);

        await WaitUntilAsync(() => !File.Exists(partialFile), "the abandoned partial file to be deleted");
    }

    // The first run deletes the older file and keeps the younger one, which a later hourly run deletes once it is old enough
    [Fact]
    public async Task PartialFileThatBecomesAbandoned_IsDeletedByTheNextRunAfterThat()
    {
        string olderFile = directory.CreateFile(FileAttributes.Hidden, NowUtc.AddDays(-2), "Videos", "a.bin.partial");
        string youngerFile = directory.CreateFile(FileAttributes.Hidden, NowUtc.AddMinutes(-30), "Videos", "b.bin.partial");
        await StartServiceAsync(directory.FullPath);
        await WaitUntilAsync(() => !File.Exists(olderFile), "the first run");
        Assert.True(File.Exists(youngerFile));

        clock.Advance(UploadConstants.AbandonedPartialUploadAge);

        await WaitUntilAsync(() => !File.Exists(youngerFile), "a run after the younger file was abandoned long enough");
    }

    // The base file directory can be a whole drive, with hidden .partial files that other programs made, also below a row that
    // no category leads to
    [Fact]
    public async Task PartialFileOutsideTheFileDirectories_IsKept()
    {
        string otherFile = directory.CreateFile(FileAttributes.Hidden, NowUtc.AddDays(-2), "a.bin.partial");
        string otherFileDirectoryFile = directory.CreateFile(FileAttributes.Hidden, NowUtc.AddDays(-2), "Another program", "a.bin.partial");
        string sharedFile = directory.CreateFile(FileAttributes.Hidden, NowUtc.AddDays(-2), "Another program", "Shared", "a.bin.partial");
        string partialFile = directory.CreateFile(FileAttributes.Hidden, NowUtc.AddDays(-2), "Videos", "2024", "a.bin.partial");

        await StartServiceAsync(directory.FullPath);
        await WaitUntilAsync(() => !File.Exists(partialFile), "the first run");
        await service!.StopAsync(TestContext.Current.CancellationToken);

        Assert.True(File.Exists(otherFile));
        Assert.True(File.Exists(otherFileDirectoryFile));
        Assert.True(File.Exists(sharedFile));
    }

    // A base file directory that is missing (a drive not mounted yet) is logged, and the next run looks again
    [Fact]
    public async Task BaseFileDirectoryMissingAtFirst_IsCleanedOnceItExists()
    {
        string baseFileDirectory = directory.PathOf("not-there-yet");
        await StartServiceAsync(baseFileDirectory);
        await Task.Delay(200, TestContext.Current.CancellationToken);

        string partialFile = directory.CreateFile(FileAttributes.Hidden, NowUtc.AddDays(-2), "not-there-yet", "Videos", "a.bin.partial");
        clock.Advance(UploadConstants.PartialUploadCleanupInterval);

        await WaitUntilAsync(() => !File.Exists(partialFile), "the next run to delete the partial file");
    }

    private async Task StartServiceAsync(string baseFileDirectory)
    {
        IConfiguration configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { [ConfigurationKeys.BaseFileDirectoryKey] = baseFileDirectory })
            .Build();
        IFileDirectoryService fileDirectories = Substitute.For<IFileDirectoryService>();
        List<FileDirectoryResource> rows = [new() { Path = "Missing" }, new() { Path = "Videos" }, new() { Path = "Another program/Shared" }];
        _ = fileDirectories.GetFileDirectoriesAsync().Returns(rows);
        services = new ServiceCollection().AddScoped(_ => fileDirectories).BuildServiceProvider();

        service = new PartialUploadCleanupService(
            services.GetRequiredService<IServiceScopeFactory>(),
            NullLogger<PartialUploadCleanupService>.Instance,
            configuration,
            clock);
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
