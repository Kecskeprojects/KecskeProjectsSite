using Backend.Interface.SystemServices;
using NSubstitute;

namespace Tests.Mocks.Media;

// ffmpeg and ffprobe without starting a process: ffprobe describes a minute-long 1080p video, and ffmpeg writes Thumbnail to
// the path it is given last, as the real one does
internal static class MediaToolFakes
{
    public const string VideoProbe =
        /*lang=json,strict*/ """{ "streams": [ { "codec_type": "video", "width": 1920, "height": 1080 } ], "format": { "duration": "60" } }""";

    // The first bytes of a JPEG
    public static readonly byte[] Thumbnail = [0xFF, 0xD8, 0xFF, 0xE0];

    public static IMediaToolService MakingThumbnails()
    {
        IMediaToolService tools = Substitute.For<IMediaToolService>();
        _ = tools.IsAvailable.Returns(true);
        _ = tools.RunFfprobeAsync(Arg.Any<IEnumerable<string>>(), Arg.Any<CancellationToken>()).Returns(VideoProbe);
        tools.WritesThumbnailsAfter(Task.CompletedTask);
        return tools;
    }

    // ffmpeg waits for the task before it writes, so a test can hold its jobs
    public static void WritesThumbnailsAfter(this IMediaToolService tools, Task waitFor)
    {
        _ = tools.RunFfmpegAsync(Arg.Any<IEnumerable<string>>(), Arg.Any<CancellationToken>())
            .Returns(call => WriteThumbnailAsync(call.Arg<IEnumerable<string>>().Last(), waitFor));
    }

    private static async Task WriteThumbnailAsync(string path, Task waitFor)
    {
        await waitFor;
        await File.WriteAllBytesAsync(path, Thumbnail);
    }
}
