using Backend.ApiServices;
using Backend.Communication.Internal;
using Backend.Interface.SystemServices;
using Backend.Tools;
using DatabaseORM.Constants;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using NSubstitute;
using NSubstitute.ExceptionExtensions;
using Tests.Common.Tools;
using Tests.Mocks.Media;

namespace Tests.Unit.Backend.ApiServices;

// The base file directory is a temp one with a "Videos" file directory, and ffmpeg is MediaToolFakes' substitute
public sealed class ThumbnailServiceTests : IDisposable
{
    private readonly TemporaryDirectory directory = new();
    private readonly IMediaToolService tools = MediaToolFakes.MakingThumbnails();
    private readonly ThumbnailService service;

    public ThumbnailServiceTests()
    {
        _ = directory.CreateFileDirectory("Videos");
        service = CreateService();
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public void Dispose()
    {
        service.Dispose();
        directory.Dispose();
    }

    [Fact]
    public async Task GetThumbnailAsync_Video_MakesItOfTheFrameAtATenthOfItsLength()
    {
        string? thumbnail = await service.GetThumbnailAsync(WriteFile("a.mp4"), Token);

        Assert.Equal(MediaToolFakes.Thumbnail, await File.ReadAllBytesAsync(thumbnail!, Token));
        Assert.Equal("6", ValueAfter(FfmpegCalls().Single(), "-ss"));
    }

    // Seeking into a picture's 0.04 seconds would skip its only frame
    [Fact]
    public async Task GetThumbnailAsync_Picture_MakesItOfItsOnlyFrame()
    {
        _ = tools.RunFfprobeAsync(Arg.Any<IEnumerable<string>>(), Arg.Any<CancellationToken>())
            .Returns(/*lang=json,strict*/ """{ "streams": [ { "codec_type": "video", "width": 4032, "height": 3024 } ], "format": { "duration": "0.040000" } }""");

        string? thumbnail = await service.GetThumbnailAsync(WriteFile("a.jpg"), Token);

        Assert.NotNull(thumbnail);
        Assert.DoesNotContain("-ss", FfmpegCalls().Single());
    }

    [Fact]
    public async Task GetThumbnailAsync_FirstOne_IsInAHiddenFolderAtTheRoot()
    {
        string? thumbnail = await service.GetThumbnailAsync(WriteFile("a.mp4"), Token);

        DirectoryInfo thumbnails = new(directory.PathOf(".thumbnails"));
        Assert.Equal(thumbnails.FullName, Path.GetDirectoryName(thumbnail));
        Assert.True(thumbnails.Attributes.HasFlag(FileAttributes.Hidden));
    }

    [Fact]
    public async Task GetThumbnailAsync_AskedAgain_AnswersFromTheCache()
    {
        FileInfo video = WriteFile("a.mp4");
        string? first = await service.GetThumbnailAsync(video, Token);

        string? second = await service.GetThumbnailAsync(video, Token);

        Assert.Equal(first, second);
        _ = await tools.Received(1).RunFfprobeAsync(Arg.Any<IEnumerable<string>>(), Arg.Any<CancellationToken>());
        _ = Assert.Single(FfmpegCalls());
    }

    [Fact]
    public async Task GetThumbnailAsync_AskedTwiceAtOnce_MakesItOnce()
    {
        TaskCompletionSource ffmpegMayWrite = new();
        tools.WritesThumbnailsAfter(ffmpegMayWrite.Task);
        FileInfo video = WriteFile("a.mp4");

        Task<string?> first = service.GetThumbnailAsync(video, Token);
        Task<string?> second = service.GetThumbnailAsync(video, Token);
        ffmpegMayWrite.SetResult();

        Assert.Equal(await first, await second);
        _ = Assert.Single(FfmpegCalls());
    }

    // The fake ffprobe answers at once, so a job that may run reaches ffmpeg before GetThumbnailAsync returns
    [Fact]
    public async Task GetThumbnailAsync_ManyFilesAtOnce_RunsTwoJobsAtATime()
    {
        TaskCompletionSource ffmpegMayWrite = new();
        tools.WritesThumbnailsAfter(ffmpegMayWrite.Task);
        string[] names = ["a.mp4", "b.mp4", "c.mp4"];

        List<Task<string?>> asking = names.Select(name => service.GetThumbnailAsync(WriteFile(name), Token)).ToList();

        Assert.Equal(2, FfmpegCalls().Count);
        ffmpegMayWrite.SetResult();
        Assert.All(await Task.WhenAll(asking), Assert.NotNull);
        Assert.Equal(3, FfmpegCalls().Count);
    }

    // The user scrolled past it: it is ready the next time
    [Fact]
    public async Task GetThumbnailAsync_RequestStopsWaiting_TheJobStillFinishes()
    {
        TaskCompletionSource ffmpegMayWrite = new();
        tools.WritesThumbnailsAfter(ffmpegMayWrite.Task);
        FileInfo video = WriteFile("a.mp4");
        using CancellationTokenSource request = new();

        Task<string?> asking = service.GetThumbnailAsync(video, request.Token);
        await request.CancelAsync();
        _ = await Assert.ThrowsAnyAsync<OperationCanceledException>(() => asking);
        ffmpegMayWrite.SetResult();

        Assert.NotNull(await service.GetThumbnailAsync(video, Token));
        _ = Assert.Single(FfmpegCalls());
    }

    [Fact]
    public async Task GetThumbnailAsync_FfmpegFails_RemembersTheFileHasNone()
    {
        _ = tools.RunFfmpegAsync(Arg.Any<IEnumerable<string>>(), Arg.Any<CancellationToken>())
            .ThrowsAsync(new InvalidOperationException("ffmpeg.exe failed with exit code 1: Invalid data found when processing input"));
        FileInfo video = WriteFile("a.mp4");

        Assert.Null(await service.GetThumbnailAsync(video, Token));
        Assert.Null(await service.GetThumbnailAsync(video, Token));
        _ = Assert.Single(FfmpegCalls());
    }

    // As ffmpeg does when it seeks past the last frame
    [Fact]
    public async Task GetThumbnailAsync_FfmpegWritesNothing_RemembersTheFileHasNone()
    {
        _ = tools.RunFfmpegAsync(Arg.Any<IEnumerable<string>>(), Arg.Any<CancellationToken>()).Returns(Task.CompletedTask);
        FileInfo video = WriteFile("a.mp4");

        Assert.Null(await service.GetThumbnailAsync(video, Token));
        Assert.Null(await service.GetThumbnailAsync(video, Token));
        _ = Assert.Single(FfmpegCalls());
    }

    [Fact]
    public async Task GetThumbnailAsync_FfprobeFails_MakesItOfTheFirstFrame()
    {
        _ = tools.RunFfprobeAsync(Arg.Any<IEnumerable<string>>(), Arg.Any<CancellationToken>())
            .ThrowsAsync(new TimeoutException("ffprobe.exe took longer than 60 seconds."));

        Assert.NotNull(await service.GetThumbnailAsync(WriteFile("a.mp4"), Token));
        Assert.DoesNotContain("-ss", FfmpegCalls().Single());
    }

    [Fact]
    public async Task GetThumbnailAsync_FileChanged_MakesANewOne()
    {
        FileInfo video = WriteFile("a.mp4");
        string? before = await service.GetThumbnailAsync(video, Token);
        File.SetLastWriteTimeUtc(video.FullName, video.LastWriteTimeUtc.AddMinutes(1));
        video.Refresh();

        string? after = await service.GetThumbnailAsync(video, Token);

        Assert.NotEqual(before, after);
        Assert.Equal(2, FfmpegCalls().Count);
    }

    [Theory]
    [InlineData("notes.txt")]
    [InlineData("song.mp3")]
    [InlineData("drawing.svg")]
    public async Task GetThumbnailAsync_NotAVideoOrAPicture_HasNone(string fileName)
    {
        Assert.Null(await service.GetThumbnailAsync(WriteFile(fileName), Token));

        _ = await tools.DidNotReceive().RunFfprobeAsync(Arg.Any<IEnumerable<string>>(), Arg.Any<CancellationToken>());
        Assert.Empty(FfmpegCalls());
    }

    [Fact]
    public async Task GetThumbnailAsync_FfmpegUnavailable_HasNone()
    {
        _ = tools.IsAvailable.Returns(false);

        Assert.Null(await service.GetThumbnailAsync(WriteFile("a.mp4"), Token));

        Assert.Empty(FfmpegCalls());
        Assert.False(Directory.Exists(directory.PathOf(".thumbnails")));
    }

    #region GetFacts
    [Fact]
    public void GetFacts_BeforeTheThumbnailIsAskedFor_IsNull()
    {
        Assert.Null(service.GetFacts(WriteFile("a.mp4")));
    }

    [Fact]
    public async Task GetFacts_AfterTheThumbnail_HasWhatFfprobeFound()
    {
        FileInfo video = WriteFile("a.mp4");
        _ = await service.GetThumbnailAsync(video, Token);

        MediaFacts? facts = service.GetFacts(video);

        Assert.Equal(60, facts?.LengthInSeconds);
        Assert.Equal(1920, facts?.Width);
        Assert.Equal(1080, facts?.Height);
        Assert.True(facts?.HasThumbnail);
    }

    [Fact]
    public async Task GetFacts_FfmpegFailed_HasNoThumbnail()
    {
        _ = tools.RunFfmpegAsync(Arg.Any<IEnumerable<string>>(), Arg.Any<CancellationToken>()).Returns(Task.CompletedTask);
        FileInfo video = WriteFile("a.mp4");
        _ = await service.GetThumbnailAsync(video, Token);

        Assert.False(service.GetFacts(video)?.HasThumbnail);
    }

    [Fact]
    public async Task GetFacts_AfterARestart_ReadsThemFromTheFolder()
    {
        FileInfo video = WriteFile("a.mp4");
        _ = await service.GetThumbnailAsync(video, Token);
        using ThumbnailService restarted = CreateService();

        Assert.Equal(60, restarted.GetFacts(video)?.LengthInSeconds);
    }

    // As after a crash in the middle of writing it
    [Fact]
    public async Task GetFacts_FactsFileUnreadable_IsNullAndTheJobRunsAgain()
    {
        FileInfo video = WriteFile("a.mp4");
        _ = Directory.CreateDirectory(directory.PathOf(".thumbnails"));
        await File.WriteAllTextAsync(directory.PathOf(".thumbnails", MediaTools.CacheName(video) + ".json"), "{ \"LengthIn", Token);

        Assert.Null(service.GetFacts(video));
        Assert.NotNull(await service.GetThumbnailAsync(video, Token));
        Assert.Equal(60, service.GetFacts(video)?.LengthInSeconds);
    }

    [Fact]
    public void GetFacts_NotAVideoOrAPicture_IsNull()
    {
        Assert.Null(service.GetFacts(WriteFile("notes.txt")));
    }
    #endregion

    #region DeleteOrphans
    [Fact]
    public async Task DeleteOrphans_FileGone_DeletesItsThumbnailAndFacts()
    {
        FileInfo video = WriteFile("a.mp4");
        _ = await service.GetThumbnailAsync(video, Token);
        video.Delete();

        Assert.Equal(1, service.DeleteOrphans());

        Assert.Empty(Directory.GetFiles(directory.PathOf(".thumbnails")));
    }

    // Also after a restart, when only the facts file tells which file they belong to
    [Fact]
    public async Task DeleteOrphans_AfterARestart_KeepsThoseOfTheFilesStillThere()
    {
        _ = directory.CreateFileDirectory("Videos", "2024");
        FileInfo gone = WriteFile("gone.mp4");
        FileInfo picture = WriteFile(Path.Combine("2024", "b.jpg"));
        _ = await service.GetThumbnailAsync(gone, Token);
        string? kept = await service.GetThumbnailAsync(picture, Token);
        gone.Delete();
        using ThumbnailService restarted = CreateService();

        Assert.Equal(1, restarted.DeleteOrphans());

        Assert.True(File.Exists(kept));
        Assert.Equal(2, Directory.GetFiles(directory.PathOf(".thumbnails")).Length);
    }

    [Fact]
    public async Task DeleteOrphans_FileChanged_DeletesTheOldOnesOnly()
    {
        FileInfo video = WriteFile("a.mp4");
        string? before = await service.GetThumbnailAsync(video, Token);
        File.SetLastWriteTimeUtc(video.FullName, video.LastWriteTimeUtc.AddMinutes(1));
        video.Refresh();
        string? after = await service.GetThumbnailAsync(video, Token);

        Assert.Equal(1, service.DeleteOrphans());

        Assert.False(File.Exists(before));
        Assert.True(File.Exists(after));
    }

    // A file ffmpeg failed on has facts but no thumbnail
    [Fact]
    public async Task DeleteOrphans_FileWithoutAThumbnailGone_DeletesItsFacts()
    {
        _ = tools.RunFfmpegAsync(Arg.Any<IEnumerable<string>>(), Arg.Any<CancellationToken>()).Returns(Task.CompletedTask);
        FileInfo video = WriteFile("a.mp4");
        _ = await service.GetThumbnailAsync(video, Token);
        video.Delete();

        Assert.Equal(1, service.DeleteOrphans());

        Assert.Empty(Directory.GetFiles(directory.PathOf(".thumbnails")));
    }

    // One a job is writing at the moment looks like that too, and the next job writes a broken one again
    [Fact]
    public async Task DeleteOrphans_FactsUnreadable_KeepsThemAndTheThumbnail()
    {
        FileInfo video = WriteFile("a.mp4");
        string? thumbnail = await service.GetThumbnailAsync(video, Token);
        await File.WriteAllTextAsync(Path.ChangeExtension(thumbnail!, ".json"), "{ \"FilePa", Token);
        using ThumbnailService restarted = CreateService();

        Assert.Equal(0, restarted.DeleteOrphans());

        Assert.True(File.Exists(thumbnail));
    }

    // The same name and time again must not bring back what was known of the old file
    [Fact]
    public async Task DeleteOrphans_FileGone_ForgetsItsFacts()
    {
        FileInfo video = WriteFile("a.mp4");
        _ = await service.GetThumbnailAsync(video, Token);
        DateTime lastWriteUtc = video.LastWriteTimeUtc;
        video.Delete();
        _ = service.DeleteOrphans();

        FileInfo again = WriteFile("a.mp4");
        File.SetLastWriteTimeUtc(again.FullName, lastWriteUtc);
        again.Refresh();

        Assert.Null(service.GetFacts(again));
    }

    [Fact]
    public void DeleteOrphans_NoThumbnailFolder_DeletesNothing()
    {
        Assert.Equal(0, service.DeleteOrphans());
    }
    #endregion

    private ThumbnailService CreateService()
    {
        IConfiguration configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { [ConfigurationKeys.BaseFileDirectoryKey] = directory.FullPath })
            .Build();

        return new ThumbnailService(NullLogger<ThumbnailService>.Instance, configuration, tools, Substitute.For<IHostApplicationLifetime>());
    }

    private FileInfo WriteFile(string name)
    {
        string path = directory.PathOf("Videos", name);
        File.WriteAllBytes(path, [1, 2, 3]);
        return new FileInfo(path);
    }

    private List<List<string>> FfmpegCalls()
    {
        return tools.ReceivedCalls()
            .Where(call => call.GetMethodInfo().Name == nameof(IMediaToolService.RunFfmpegAsync))
            .Select(call => ((IEnumerable<string>) call.GetArguments()[0]!).ToList())
            .ToList();
    }

    private static string ValueAfter(List<string> arguments, string option)
    {
        return arguments[arguments.IndexOf(option) + 1];
    }
}
