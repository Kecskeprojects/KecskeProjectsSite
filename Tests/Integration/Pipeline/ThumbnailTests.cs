using Backend.Tools;
using NSubstitute;
using System.Net;
using System.Text.Json;
using Tests.Common.Tools;
using Tests.Mocks.Media;

namespace Tests.Integration.Pipeline;

// GetThumbnail/{path}/{hash} serves a video's or a picture's thumbnail, made by TestBackend's substitute ffmpeg
[Collection(MapsterGlobalSettingsCollection.Name)]
public class ThumbnailTests
{
    private const string Password = "correct horse";

    [Fact]
    public async Task GetThumbnail_Video_ServesItsThumbnail()
    {
        await using TestBackend backend = await StartWithAVideoAsync();
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.GetAsync(ThumbnailUrl(backend, "a.mp4"), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("image/jpeg", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal(MediaToolFakes.Thumbnail, await response.Content.ReadAsByteArrayAsync(TestContext.Current.CancellationToken));
        Assert.True(response.Headers.CacheControl?.NoCache);
        Assert.True(response.Headers.CacheControl?.Private);
    }

    [Fact]
    public async Task GetThumbnail_TheBrowserHasIt_Answers304()
    {
        await using TestBackend backend = await StartWithAVideoAsync();
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);
        using HttpResponseMessage first = await client.GetAsync(ThumbnailUrl(backend, "a.mp4"), TestContext.Current.CancellationToken);
        using HttpRequestMessage again = new(HttpMethod.Get, ThumbnailUrl(backend, "a.mp4"));
        again.Headers.IfNoneMatch.Add(first.Headers.ETag!);

        using HttpResponseMessage response = await client.SendAsync(again, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.NotModified, response.StatusCode);
    }

    [Fact]
    public async Task GetThumbnail_FileTheAccountCantAccess_AnswersAsAnUnknownHash()
    {
        await using TestBackend backend = await StartWithAVideoAsync();
        _ = await backend.AddAccountAsync("anna", Password);
        using HttpClient admin = await backend.CreateLoggedInClientAsync("kecske", Password);
        using HttpClient other = await backend.CreateLoggedInClientAsync("anna", Password);

        using HttpResponseMessage unknown = await admin.GetAsync(ThumbnailUrl(backend, "missing.mp4"), TestContext.Current.CancellationToken);
        using HttpResponseMessage refused = await other.GetAsync(ThumbnailUrl(backend, "a.mp4"), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.NotFound, refused.StatusCode);
        Assert.Equal(
            await unknown.Content.ReadAsStringAsync(TestContext.Current.CancellationToken),
            await refused.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        _ = await backend.Ffmpeg.DidNotReceive().RunFfprobeAsync(Arg.Any<IEnumerable<string>>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task GetFileList_AfterTheThumbnail_SendsTheVideosLengthAndSize()
    {
        await using TestBackend backend = await StartWithAVideoAsync();
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);
        using HttpResponseMessage thumbnail = await client.GetAsync(ThumbnailUrl(backend, "a.mp4"), TestContext.Current.CancellationToken);

        using HttpResponseMessage response = await client.GetAsync("/api/File/GetFileList/Videos", TestContext.Current.CancellationToken);

        JsonElement file = (await JsonResponses.ContentOf(response))[0];
        Assert.Equal(60, file.GetProperty("lengthInSeconds").GetDouble());
        Assert.Equal(1920, file.GetProperty("width").GetInt32());
        Assert.Equal(1080, file.GetProperty("height").GetInt32());
        Assert.True(file.GetProperty("hasThumbnail").GetBoolean());
    }

    [Fact]
    public async Task GetThumbnail_FileWithoutOne_Answers404()
    {
        await using TestBackend backend = await StartWithAVideoAsync();
        await File.WriteAllTextAsync(backend.Files.PathOf("Videos", "notes.txt"), "text", TestContext.Current.CancellationToken);
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.GetAsync(ThumbnailUrl(backend, "notes.txt"), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("This file has no thumbnail.", await JsonResponses.ErrorOf(response));
    }

    // "Videos" for the Admin role, with a.mp4, and the admin account "kecske"
    private static async Task<TestBackend> StartWithAVideoAsync()
    {
        TestBackend backend = await TestBackend.StartAsync();

        backend.ShareFileDirectory("Videos", "Admin");
        await File.WriteAllBytesAsync(backend.Files.PathOf("Videos", "a.mp4"), [1, 2, 3], TestContext.Current.CancellationToken);
        _ = await backend.AddAccountAsync("kecske", Password, "Admin");

        return backend;
    }

    private static string ThumbnailUrl(TestBackend backend, string fileName)
    {
        string hash = EncryptionTools.GetMD5HashHexString(backend.Files.PathOf("Videos", fileName));
        return $"/api/File/GetThumbnail/Videos/{hash}";
    }
}
