using Backend.ApiServices;
using Backend.Communication.Internal;
using Backend.Interface.SystemServices;
using DatabaseORM.Constants;
using Microsoft.Extensions.Configuration;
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
        Assert.Equal("6", CommandLine.ValueAfter(FfmpegCalls().Single(), "-ss"));
    }

    // Seeking into a picture's 0.04 seconds would skip its only frame
    [Fact]
    public async Task GetThumbnailAsync_Picture_MakesItOfItsOnlyFrame()
    {
        _ = tools.RunFfprobeAsync(Arg.Any<IEnumerable<string>>())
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
        _ = await tools.Received(1).RunFfprobeAsync(Arg.Any<IEnumerable<string>>());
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
    public async Task GetThumbnailAsync_ManyFilesAtOnce_MakesOneAtATime()
    {
        TaskCompletionSource ffmpegMayWrite = new();
        tools.WritesThumbnailsAfter(ffmpegMayWrite.Task);
        string[] names = ["a.mp4", "b.mp4", "c.mp4"];

        List<Task<string?>> asking = names.Select(name => service.GetThumbnailAsync(WriteFile(name), Token)).ToList();

        _ = Assert.Single(FfmpegCalls());
        ffmpegMayWrite.SetResult();
        Assert.All(await Task.WhenAll(asking), Assert.NotNull);
        Assert.Equal(3, FfmpegCalls().Count);
    }

    // The user scrolled on or left the page: what is started finishes, and the rest is never read from the drive
    [Fact]
    public async Task GetThumbnailAsync_RequestsStopWaiting_OnlyTheStartedOneIsMade()
    {
        TaskCompletionSource ffmpegMayWrite = new();
        tools.WritesThumbnailsAfter(ffmpegMayWrite.Task);
        FileInfo started = WriteFile("a.mp4");
        using CancellationTokenSource requests = new();

        Task<string?> asking = service.GetThumbnailAsync(started, requests.Token);
        Task<string?> waiting = service.GetThumbnailAsync(WriteFile("b.mp4"), requests.Token);
        await requests.CancelAsync();
        _ = await Assert.ThrowsAnyAsync<OperationCanceledException>(() => waiting);
        ffmpegMayWrite.SetResult();

        Assert.NotNull(await asking);
        Assert.True(service.GetFacts(started)?.HasThumbnail);
        _ = Assert.Single(FfmpegCalls());
    }

    // Such as a folder the app may not write to: here a file has the thumbnail folder's name
    [Fact]
    public async Task GetThumbnailAsync_ThumbnailFolderCantBeMade_ThrowsAndTheNextRequestTriesAgain()
    {
        FileInfo video = WriteFile("a.mp4");
        await File.WriteAllTextAsync(directory.PathOf(".thumbnails"), "", Token);

        _ = await Assert.ThrowsAnyAsync<IOException>(() => service.GetThumbnailAsync(video, Token));
        File.Delete(directory.PathOf(".thumbnails"));

        Assert.NotNull(await service.GetThumbnailAsync(video, Token));
    }

    [Fact]
    public async Task GetThumbnailAsync_FfmpegFails_RemembersTheFileHasNone()
    {
        _ = tools.RunFfmpegAsync(Arg.Any<IEnumerable<string>>())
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
        _ = tools.RunFfmpegAsync(Arg.Any<IEnumerable<string>>()).Returns(Task.CompletedTask);
        FileInfo video = WriteFile("a.mp4");

        Assert.Null(await service.GetThumbnailAsync(video, Token));
        Assert.Null(await service.GetThumbnailAsync(video, Token));
        _ = Assert.Single(FfmpegCalls());
    }

    [Fact]
    public async Task GetThumbnailAsync_FfprobeFails_MakesItOfTheFirstFrame()
    {
        _ = tools.RunFfprobeAsync(Arg.Any<IEnumerable<string>>())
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
        _ = tools.RunFfmpegAsync(Arg.Any<IEnumerable<string>>()).Returns(Task.CompletedTask);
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

        _ = await tools.DidNotReceive().RunFfprobeAsync(Arg.Any<IEnumerable<string>>());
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
        Assert.True(facts?.HasThumbnail);
    }

    [Fact]
    public async Task GetFacts_FfmpegFailed_HasNoThumbnail()
    {
        _ = tools.RunFfmpegAsync(Arg.Any<IEnumerable<string>>()).Returns(Task.CompletedTask);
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

    private ThumbnailService CreateService()
    {
        IConfiguration configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { [ConfigurationKeys.BaseFileDirectoryKey] = directory.FullPath })
            .Build();

        return new ThumbnailService(NullLogger<ThumbnailService>.Instance, configuration, tools);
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
}
