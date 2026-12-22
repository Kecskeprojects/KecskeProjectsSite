using Backend.ApiServices;
using Backend.Communication.Internal;
using Backend.Interface.SystemServices;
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
    public async Task GetThumbnailAsync_AnyFile_KeepsItAtTheFilesOwnPathInAHiddenFolderAtTheRoot()
    {
        _ = directory.CreateFileDirectory("Videos", "2024");

        string? thumbnail = await service.GetThumbnailAsync(WriteFile(Path.Combine("2024", "a.mp4")), Token);

        Assert.Equal(directory.PathOf(".thumbnails", "Videos", "2024", "a.mp4.jpg"), thumbnail);
        Assert.Equal(["a.mp4.jpg", "a.mp4.json"], Directory.GetFiles(Path.GetDirectoryName(thumbnail)!).Select(Path.GetFileName).Order(StringComparer.Ordinal));
        Assert.True(File.GetAttributes(directory.PathOf(".thumbnails")).HasFlag(FileAttributes.Hidden));
    }

    [Fact]
    public async Task GetThumbnailAsync_SameNameWithAnotherExtension_EachHasItsOwn()
    {
        string? first = await service.GetThumbnailAsync(WriteFile("a.mp4"), Token);
        string? second = await service.GetThumbnailAsync(WriteFile("a.mkv"), Token);

        Assert.NotEqual(first, second);
        Assert.Equal(2, FfmpegCalls().Count);
    }

    // The path comes from the address, where the case doesn't matter
    [Fact]
    public async Task GetThumbnailAsync_PathInAnotherCase_IsTheSameFile()
    {
        FileInfo video = WriteFile("a.mp4");
        _ = await service.GetThumbnailAsync(video, Token);

        Assert.NotNull(await service.GetThumbnailAsync(new FileInfo(directory.PathOf("VIDEOS", "A.MP4")), Token));
        _ = Assert.Single(FfmpegCalls());
    }

    // The longest name Windows allows has no room for another extension
    [Theory]
    [InlineData(250, true)]
    [InlineData(251, false)]
    public async Task GetThumbnailAsync_LongName_HasOneIfTheExtensionsFit(int nameLength, bool hasOne)
    {
        FileInfo video = WriteFile(new string('a', nameLength - ".mp4".Length) + ".mp4");

        Assert.Equal(hasOne, service.CanMakeThumbnail(video));
        Assert.Equal(hasOne, await service.GetThumbnailAsync(video, Token) is not null);
        Assert.Equal(hasOne, service.GetFacts(video) is not null);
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
    public async Task GetThumbnailAsync_FileChanged_ReplacesTheOldOne()
    {
        FileInfo video = WriteFile("a.mp4");
        string? before = await service.GetThumbnailAsync(video, Token);
        await File.WriteAllTextAsync(before!, "the old one", Token);
        Change(video);

        string? after = await service.GetThumbnailAsync(video, Token);

        Assert.Equal(before, after);
        Assert.Equal(MediaToolFakes.Thumbnail, await File.ReadAllBytesAsync(after!, Token));
        Assert.Equal(2, FfmpegCalls().Count);
    }

    [Fact]
    public async Task GetThumbnailAsync_FileChangedToOneFfmpegCantRead_DoesntGiveTheOldOne()
    {
        FileInfo video = WriteFile("a.mp4");
        _ = await service.GetThumbnailAsync(video, Token);
        _ = tools.RunFfmpegAsync(Arg.Any<IEnumerable<string>>(), Arg.Any<CancellationToken>()).Returns(Task.CompletedTask);
        Change(video);

        Assert.Null(await service.GetThumbnailAsync(video, Token));
        Assert.Null(await service.GetThumbnailAsync(video, Token));
    }

    // The thumbnail folder, or a part of it, may be deleted while the backend runs
    [Fact]
    public async Task GetThumbnailAsync_DeletedByHand_MakesItAgain()
    {
        FileInfo video = WriteFile("a.mp4");
        _ = await service.GetThumbnailAsync(video, Token);
        Directory.Delete(directory.PathOf(".thumbnails"), recursive: true);

        string? thumbnail = await service.GetThumbnailAsync(video, Token);

        Assert.True(File.Exists(thumbnail));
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
        _ = Directory.CreateDirectory(directory.PathOf(".thumbnails", "Videos"));
        await File.WriteAllTextAsync(directory.PathOf(".thumbnails", "Videos", "a.mp4.json"), "{ \"LengthIn", Token);

        Assert.Null(service.GetFacts(video));
        Assert.NotNull(await service.GetThumbnailAsync(video, Token));
        Assert.Equal(60, service.GetFacts(video)?.LengthInSeconds);
    }

    // Until its thumbnail is asked for again, also after a restart
    [Fact]
    public async Task GetFacts_FileChanged_IsNull()
    {
        FileInfo video = WriteFile("a.mp4");
        _ = await service.GetThumbnailAsync(video, Token);
        Change(video);
        using ThumbnailService restarted = CreateService();

        Assert.Null(service.GetFacts(video));
        Assert.Null(restarted.GetFacts(video));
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

        Assert.Empty(ThumbnailFolderFiles());
    }

    // Also after a restart, when nothing is known of the files yet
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
        Assert.Equal(2, ThumbnailFolderFiles().Length);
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

        Assert.Empty(ThumbnailFolderFiles());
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

    private static void Change(FileInfo file)
    {
        File.SetLastWriteTimeUtc(file.FullName, file.LastWriteTimeUtc.AddMinutes(1));
        file.Refresh();
    }

    private string[] ThumbnailFolderFiles()
    {
        return Directory.GetFiles(directory.PathOf(".thumbnails"), "*", SearchOption.AllDirectories);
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
