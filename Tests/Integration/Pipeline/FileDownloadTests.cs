using System.Net;
using System.Net.Http.Headers;
using Tests.Common.Tools;

namespace Tests.Integration.Pipeline;

// GetSingle/{path}?fileName={file} serves a file with range support, so a browser can stream a video and seek in it
[Collection(MapsterGlobalSettingsCollection.Name)]
public class FileDownloadTests
{
    private const string Password = "correct horse";

    private const string NoAccessMessage = "This file or directory does not exist, or you have no access to it.";

    private static readonly byte[] video = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

    [Fact]
    public async Task GetSingle_WholeFile_ServesItsBytes()
    {
        await using TestBackend backend = await StartWithAVideoAsync();
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.GetAsync(SingleFileUrl("a.mp4"), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(video, await response.Content.ReadAsByteArrayAsync(TestContext.Current.CancellationToken));
    }

    // Its address ends in the file directory's name, which the browser would otherwise save it as
    [Fact]
    public async Task GetSingle_Download_NamesTheFile()
    {
        await using TestBackend backend = await StartWithAVideoAsync();
        await File.WriteAllBytesAsync(backend.Files.PathOf("Videos", "Nyár 2024.mp4"), video, TestContext.Current.CancellationToken);
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.GetAsync(SingleFileUrl("Nyár 2024.mp4"), TestContext.Current.CancellationToken);

        ContentDispositionHeaderValue? disposition = response.Content.Headers.ContentDisposition;
        Assert.Equal("attachment", disposition?.DispositionType);
        Assert.Equal("Nyár 2024.mp4", disposition?.FileNameStar);
    }

    // What means something else in an address, and names IIS wouldn't let through in a path
    [Theory]
    [InlineData("a+b & c=d #1 100%.txt")]
    [InlineData("web.config")]
    public async Task GetSingle_NameWithSpecialMeaning_ServesTheFile(string name)
    {
        await using TestBackend backend = await StartWithAVideoAsync();
        await File.WriteAllBytesAsync(backend.Files.PathOf("Videos", name), [42], TestContext.Current.CancellationToken);
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.GetAsync(SingleFileUrl(name), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal([42], await response.Content.ReadAsByteArrayAsync(TestContext.Current.CancellationToken));
    }

    [Fact]
    public async Task GetSingle_RangeRequest_Answers206WithThatPart()
    {
        await using TestBackend backend = await StartWithAVideoAsync();
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);
        using HttpRequestMessage request = new(HttpMethod.Get, SingleFileUrl("a.mp4"));
        request.Headers.Range = new RangeHeaderValue(2, 5);

        using HttpResponseMessage response = await client.SendAsync(request, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.PartialContent, response.StatusCode);
        Assert.Equal("bytes 2-5/10", response.Content.Headers.ContentRange?.ToString());
        Assert.Equal(video[2..6], await response.Content.ReadAsByteArrayAsync(TestContext.Current.CancellationToken));
    }

    // The browser asks again each time it shows the file, also for a part of it, as the preview of a text does
    [Theory]
    [InlineData(null)]
    [InlineData(5L)]
    public async Task GetSingle_TheBrowserHasIt_Answers304UntilTheFileChanges(long? lastByte)
    {
        await using TestBackend backend = await StartWithAVideoAsync();
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);
        using HttpResponseMessage first = await AskAsync(null);
        DateTimeOffset? lastModified = first.Content.Headers.LastModified;

        using HttpResponseMessage unchanged = await AskAsync(lastModified);
        File.SetLastWriteTimeUtc(backend.Files.PathOf("Videos", "a.mp4"), lastModified!.Value.UtcDateTime.AddMinutes(1));
        using HttpResponseMessage changed = await AskAsync(lastModified);

        Assert.Equal("no-cache, private", first.Headers.CacheControl?.ToString());
        Assert.Equal(HttpStatusCode.NotModified, unchanged.StatusCode);
        Assert.Equal(first.StatusCode, changed.StatusCode);

        async Task<HttpResponseMessage> AskAsync(DateTimeOffset? ifModifiedSince)
        {
            using HttpRequestMessage request = new(HttpMethod.Get, SingleFileUrl("a.mp4"));
            request.Headers.Range = lastByte is null ? null : new RangeHeaderValue(0, lastByte);
            request.Headers.IfModifiedSince = ifModifiedSince;
            return await client.SendAsync(request, TestContext.Current.CancellationToken);
        }
    }

    [Fact]
    public async Task GetSingle_HiddenFile_Answers404()
    {
        await using TestBackend backend = await StartWithAVideoAsync();
        string hiddenFile = backend.Files.PathOf("Videos", "secret.mp4");
        await File.WriteAllBytesAsync(hiddenFile, video, TestContext.Current.CancellationToken);
        File.SetAttributes(hiddenFile, FileAttributes.Hidden);
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.GetAsync(SingleFileUrl("secret.mp4"), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(NoAccessMessage, await JsonResponses.ErrorOf(response));
    }

    // Asking for a file the account can't access tells it nothing
    [Fact]
    public async Task GetSingle_FileTheAccountCantAccess_AnswersAsAMissingOne()
    {
        await using TestBackend backend = await StartWithAVideoAsync();
        _ = await backend.AddAccountAsync("anna", Password);
        using HttpClient admin = await backend.CreateLoggedInClientAsync("kecske", Password);
        using HttpClient other = await backend.CreateLoggedInClientAsync("anna", Password);

        using HttpResponseMessage missing = await admin.GetAsync(SingleFileUrl("missing.mp4"), TestContext.Current.CancellationToken);
        using HttpResponseMessage refused = await other.GetAsync(SingleFileUrl("a.mp4"), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
        Assert.Equal(missing.StatusCode, refused.StatusCode);
        Assert.Equal(
            await missing.Content.ReadAsStringAsync(TestContext.Current.CancellationToken),
            await refused.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }

    // An ApiException from FileAccessTools reaches the client through ErrorLoggingFilter
    [Fact]
    public async Task GetFileList_WithoutTheCategorysRole_Answers404WithTheMessage()
    {
        await using TestBackend backend = await StartWithAVideoAsync();
        _ = await backend.AddAccountAsync("anna", Password);
        using HttpClient client = await backend.CreateLoggedInClientAsync("anna", Password);

        using HttpResponseMessage response = await client.GetAsync("/api/File/GetFileList/Videos", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(NoAccessMessage, await JsonResponses.ErrorOf(response));
    }

    // "Videos" for the Admin role, with a 10-byte a.mp4, and the admin account "kecske"
    private static async Task<TestBackend> StartWithAVideoAsync()
    {
        TestBackend backend = await TestBackend.StartAsync();

        backend.ShareFileDirectory("Videos", "Admin");
        await File.WriteAllBytesAsync(backend.Files.PathOf("Videos", "a.mp4"), video, TestContext.Current.CancellationToken);
        _ = await backend.AddAccountAsync("kecske", Password, "Admin");

        return backend;
    }

    private static string SingleFileUrl(string fileName)
    {
        return $"/api/File/GetSingle/Videos?fileName={Uri.EscapeDataString(fileName)}";
    }
}
