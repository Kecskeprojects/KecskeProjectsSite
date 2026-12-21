using Backend.ApiServices;
using Backend.BackgroundServices;
using Backend.Interface.SystemServices;
using Backend.Tools;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Constants;
using DatabaseORM.Interface.Service;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Time.Testing;
using NSubstitute;
using Tests.Common.Tools;

namespace Tests.Unit.Backend.BackgroundServices;

// The service as the app runs it, from StartAsync to StopAsync, on a temp base file directory whose rows name the category
// "Videos". ThumbnailServiceTests tests which thumbnails go; these test that a run happens, and when it doesn't
public sealed class ThumbnailCleanupServiceTests : IAsyncDisposable
{
    private readonly TemporaryDirectory directory = new();
    private readonly FakeTimeProvider clock = new(new DateTimeOffset(2026, 12, 21, 12, 0, 0, TimeSpan.Zero));
    private readonly List<FileDirectoryResource> rows = [new() { Path = "Videos" }];
    private ServiceProvider? services;
    private ThumbnailService? thumbnailService;
    private ThumbnailCleanupService? service;

    private DateTime NowUtc => clock.GetUtcNow().UtcDateTime;

    public async ValueTask DisposeAsync()
    {
        if (service is not null)
        {
            await service.StopAsync(CancellationToken.None);
            service.Dispose();
        }

        thumbnailService?.Dispose();
        if (services is not null)
        {
            await services.DisposeAsync();
        }

        directory.Dispose();
    }

    [Fact]
    public async Task StartAsync_ThumbnailOfAFileThatIsGone_IsDeletedAtOnce()
    {
        string video = directory.CreateFile(FileAttributes.Normal, NowUtc.AddDays(-3), "Videos", "a.mp4");
        string kept = directory.CreateFile(FileAttributes.Normal, NowUtc.AddDays(-2), ".thumbnails", MediaTools.CacheName(new FileInfo(video)) + ".jpg");
        string orphan = directory.CreateFile(FileAttributes.Normal, NowUtc.AddDays(-2), ".thumbnails", "0123456789abcdef0123456789abcdef-1.jpg");

        await StartServiceAsync();

        await WaitUntilAsync(() => !File.Exists(orphan), "the orphaned thumbnail to be deleted");
        Assert.True(File.Exists(kept));
    }

    // A thumbnail a job wrote in the last hour is left to the next day's run
    [Fact]
    public async Task ThumbnailOfAFileThatIsGone_IsDeletedByTheNextDaysRun()
    {
        string orphan = directory.CreateFile(FileAttributes.Normal, NowUtc.AddMinutes(-10), ".thumbnails", "0123456789abcdef0123456789abcdef-1.jpg");
        _ = directory.CreateFileDirectory("Videos");
        await StartServiceAsync();
        await Task.Delay(200, TestContext.Current.CancellationToken);
        Assert.True(File.Exists(orphan));

        clock.Advance(TimeSpan.FromDays(1));

        await WaitUntilAsync(() => !File.Exists(orphan), "the next day's run");
    }

    // Without one every thumbnail would look like one of a file that is gone, as when the drive's folders were renamed
    [Fact]
    public async Task NoCategoryOnTheDisk_NothingIsDeleted()
    {
        string orphan = directory.CreateFile(FileAttributes.Normal, NowUtc.AddDays(-2), ".thumbnails", "0123456789abcdef0123456789abcdef-1.jpg");

        await StartServiceAsync();
        await Task.Delay(200, TestContext.Current.CancellationToken);
        await service!.StopAsync(TestContext.Current.CancellationToken);

        Assert.True(File.Exists(orphan));
    }

    private async Task StartServiceAsync()
    {
        IConfiguration configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { [ConfigurationKeys.BaseFileDirectoryKey] = directory.FullPath })
            .Build();
        IFileDirectoryService fileDirectories = Substitute.For<IFileDirectoryService>();
        _ = fileDirectories.GetFileDirectoriesAsync().Returns(rows);
        services = new ServiceCollection().AddScoped(_ => fileDirectories).BuildServiceProvider();
        thumbnailService = new ThumbnailService(
            NullLogger<ThumbnailService>.Instance, configuration, Substitute.For<IMediaToolService>(), Substitute.For<IHostApplicationLifetime>());

        service = new ThumbnailCleanupService(
            services.GetRequiredService<IServiceScopeFactory>(),
            NullLogger<ThumbnailCleanupService>.Instance,
            configuration,
            clock,
            thumbnailService);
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
