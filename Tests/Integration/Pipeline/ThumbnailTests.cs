using NSubstitute;
using System.Net;
using System.Text.Json;
using Tests.Common.Tools;
using Tests.Mocks.Media;

namespace Tests.Integration.Pipeline;

// GetThumbnail/{path}?fileName={file} serves a video's or a picture's thumbnail, made by TestBackend's substitute ffmpeg
[Collection(MapsterGlobalSettingsCollection.Name)]
public class ThumbnailTests
{
    [Fact]
    public async Task GetThumbnail_Video_ServesItsThumbnail()
    {
        await using TestBackend backend = await TestBackend.StartWithAVideoAsync();
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske");

        using HttpResponseMessage response = await client.GetAsync(ThumbnailUrl("a.mp4"), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("image/jpeg", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal(MediaToolFakes.Thumbnail, await response.Content.ReadAsByteArrayAsync(TestContext.Current.CancellationToken));
        Assert.Equal("max-age=259200, private", response.Headers.CacheControl?.ToString());
    }

    [Fact]
    public async Task GetThumbnail_TheBrowserHasIt_Answers304()
    {
        await using TestBackend backend = await TestBackend.StartWithAVideoAsync();
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske");
        using HttpResponseMessage first = await client.GetAsync(ThumbnailUrl("a.mp4"), TestContext.Current.CancellationToken);
        using HttpRequestMessage again = new(HttpMethod.Get, ThumbnailUrl("a.mp4"));
        again.Headers.IfModifiedSince = first.Content.Headers.LastModified;

        using HttpResponseMessage response = await client.SendAsync(again, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.NotModified, response.StatusCode);
    }

    [Fact]
    public async Task GetThumbnail_FileTheAccountCantAccess_AnswersAsAMissingOne()
    {
        await using TestBackend backend = await TestBackend.StartWithAVideoAsync();
        using HttpClient admin = await backend.CreateLoggedInClientAsync("kecske");
        using HttpClient other = await backend.AddLoggedInAccountAsync("anna");

        using HttpResponseMessage missing = await admin.GetAsync(ThumbnailUrl("missing.mp4"), TestContext.Current.CancellationToken);
        using HttpResponseMessage refused = await other.GetAsync(ThumbnailUrl("a.mp4"), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.NotFound, refused.StatusCode);
        Assert.Equal(
            await missing.Content.ReadAsStringAsync(TestContext.Current.CancellationToken),
            await refused.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        _ = await backend.Ffmpeg.DidNotReceive().RunFfprobeAsync(Arg.Any<IEnumerable<string>>());
    }

    [Fact]
    public async Task GetFileList_AfterTheThumbnail_SendsTheVideosLength()
    {
        await using TestBackend backend = await TestBackend.StartWithAVideoAsync();
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske");
        using HttpResponseMessage thumbnail = await client.GetAsync(ThumbnailUrl("a.mp4"), TestContext.Current.CancellationToken);

        using HttpResponseMessage response = await client.GetAsync("/api/File/GetFileList/Videos", TestContext.Current.CancellationToken);

        JsonElement file = (await JsonResponses.ContentOfAsync(response))[0];
        Assert.Equal(60, file.GetProperty("lengthInSeconds").GetDouble());
        Assert.True(file.GetProperty("hasThumbnail").GetBoolean());
    }

    [Fact]
    public async Task GetThumbnail_FileWithoutOne_Answers404()
    {
        await using TestBackend backend = await TestBackend.StartWithAVideoAsync();
        await File.WriteAllTextAsync(backend.Files.PathOf("Videos", "notes.txt"), "text", TestContext.Current.CancellationToken);
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske");

        using HttpResponseMessage response = await client.GetAsync(ThumbnailUrl("notes.txt"), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("This file has no thumbnail.", await JsonResponses.ErrorOfAsync(response));
        // It may get one later, so the browser must not remember this answer
        Assert.Null(response.Headers.CacheControl);
    }

    private static string ThumbnailUrl(string fileName)
    {
        return $"/api/File/GetThumbnail/Videos?fileName={Uri.EscapeDataString(fileName)}";
    }
}
