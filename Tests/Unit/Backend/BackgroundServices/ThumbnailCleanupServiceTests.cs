using Backend.ApiServices;
using Backend.BackgroundServices;
using DatabaseORM.Constants;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Time.Testing;
using NSubstitute;
using Tests.Common.Tools;
using Tests.Mocks.Media;

namespace Tests.Unit.Backend.BackgroundServices;

// The service as the app runs it, from StartAsync to StopAsync, on a temp base file directory. ThumbnailServiceTests tests which
// thumbnails go; these test when a run happens
public sealed class ThumbnailCleanupServiceTests : IAsyncDisposable
{
    private readonly TemporaryDirectory directory = new();
    private readonly FakeTimeProvider clock = new(new DateTimeOffset(2026, 12, 21, 12, 0, 0, TimeSpan.Zero));
    private readonly ThumbnailService thumbnailService;
    private readonly ThumbnailCleanupService service;

    public ThumbnailCleanupServiceTests()
    {
        IConfiguration configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { [ConfigurationKeys.BaseFileDirectoryKey] = directory.FullPath })
            .Build();
        thumbnailService = new ThumbnailService(
            NullLogger<ThumbnailService>.Instance, configuration, MediaToolFakes.MakingThumbnails(), Substitute.For<IHostApplicationLifetime>());
        service = new ThumbnailCleanupService(NullLogger<ThumbnailCleanupService>.Instance, clock, thumbnailService);
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public async ValueTask DisposeAsync()
    {
        await service.StopAsync(CancellationToken.None);
        service.Dispose();
        thumbnailService.Dispose();
        directory.Dispose();
    }

    [Fact]
    public async Task StartAsync_ThumbnailOfAFileThatIsGone_IsDeletedAtOnce()
    {
        (FileInfo video, string thumbnail) = await MakeThumbnailAsync("a.mp4");
        video.Delete();

        await service.StartAsync(Token);

        await WaitUntilAsync(() => !File.Exists(thumbnail), "the thumbnail to be deleted");
    }

    [Fact]
    public async Task ThumbnailOfAFileDeletedLater_IsDeletedByTheNextDaysRun()
    {
        (FileInfo video, string thumbnail) = await MakeThumbnailAsync("a.mp4");
        await service.StartAsync(Token);
        await Task.Delay(200, Token);
        video.Delete();
        await Task.Delay(200, Token);
        Assert.True(File.Exists(thumbnail));

        clock.Advance(TimeSpan.FromDays(1));

        await WaitUntilAsync(() => !File.Exists(thumbnail), "the next day's run");
    }

    private async Task<(FileInfo Video, string Thumbnail)> MakeThumbnailAsync(string name)
    {
        FileInfo video = new(directory.CreateFile(FileAttributes.Normal, clock.GetUtcNow().UtcDateTime, "Videos", name));
        return (video, (await thumbnailService.GetThumbnailAsync(video, Token))!);
    }

    // A run happens on another thread after the timer fires
    private static async Task WaitUntilAsync(Func<bool> condition, string what)
    {
        for (int attempt = 0; attempt < 250 && !condition(); attempt++)
        {
            await Task.Delay(20, Token);
        }

        Assert.True(condition(), $"Waited 5 seconds for {what}.");
    }
}
