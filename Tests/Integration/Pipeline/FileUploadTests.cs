using System.Net;
using System.Net.Http.Headers;
using System.Runtime.Versioning;
using Tests.Common.Tools;

namespace Tests.Integration.Pipeline;

// POST Upload/{folders}?offset=...&totalSize=... with one chunk of one file per request, as FileService.Upload sends it:
// a multipart body with the "fileName" field before the file part
[SupportedOSPlatform("windows")]
[Collection(MapsterGlobalSettingsCollection.Name)]
public class FileUploadTests
{
    private const string Password = "correct horse";

    private static readonly byte[] Bytes = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

    [Fact]
    public async Task Upload_TwoChunks_SavesTheFileAfterTheSecond()
    {
        await using TestBackend backend = await StartWithVideosAsync();
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage first = await client.PostAsync(UploadUrl(0, 10), Chunk("a.bin", Bytes[..5]), TestContext.Current.CancellationToken);
        using HttpResponseMessage second = await client.PostAsync(UploadUrl(5, 10), Chunk("a.bin", Bytes[5..]), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        Assert.Equal("Part of the file received.", await JsonResponses.MessageOf(first));
        Assert.Equal(HttpStatusCode.OK, second.StatusCode);
        Assert.Equal("File uploaded.", await JsonResponses.MessageOf(second));
        Assert.Equal(Bytes, await File.ReadAllBytesAsync(backend.Files.PathOf("Videos", "a.bin"), TestContext.Current.CancellationToken));
    }

    [Fact]
    public async Task Upload_ChunkOutOfOrder_Answers409()
    {
        await using TestBackend backend = await StartWithVideosAsync();
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.PostAsync(UploadUrl(5, 10), Chunk("a.bin", Bytes[5..]), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.StartsWith("The upload of 'a.bin' can't continue at byte 5", await JsonResponses.ErrorOf(response));
    }

    [Fact]
    public async Task Upload_WithoutTotalSize_Answers400()
    {
        await using TestBackend backend = await StartWithVideosAsync();
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.PostAsync("/api/File/Upload/Videos?offset=0", Chunk("a.bin", Bytes), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("The size of the uploaded file is missing.", await JsonResponses.ErrorOf(response));
    }

    [Fact]
    public async Task Upload_BodyThatIsntMultipart_Answers400()
    {
        await using TestBackend backend = await StartWithVideosAsync();
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.PostAsync(
            UploadUrl(0, 10),
            new FormUrlEncodedContent([new("fileName", "a.bin")]),
            TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("The request does not contain valid multipart form data.", await JsonResponses.ErrorOf(response));
    }

    [Fact]
    public async Task Upload_MultipartWithoutABoundary_Answers400()
    {
        await using TestBackend backend = await StartWithVideosAsync();
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);
        using ByteArrayContent body = new(Bytes);
        body.Headers.ContentType = new MediaTypeHeaderValue("multipart/form-data");

        using HttpResponseMessage response = await client.PostAsync(UploadUrl(0, 10), body, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("Missing boundary in multipart form data.", await JsonResponses.ErrorOf(response));
    }

    [Fact]
    public async Task Upload_NotLoggedIn_Answers401AndWritesNothing()
    {
        await using TestBackend backend = await StartWithVideosAsync();
        using HttpClient client = backend.CreateClient();

        using HttpResponseMessage response = await client.PostAsync(UploadUrl(0, 10), Chunk("a.bin", Bytes), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Empty(Directory.EnumerateFileSystemEntries(backend.Files.PathOf("Videos")));
    }

    // "Videos" for the Admin role, and the admin account "kecske"
    private static async Task<TestBackend> StartWithVideosAsync()
    {
        TestBackend backend = await TestBackend.StartAsync();
        backend.AddCategory("Videos", "Admin");
        _ = await backend.AddAccountAsync("kecske", Password, "Admin");
        return backend;
    }

    private static string UploadUrl(long offset, long totalSize)
    {
        return $"/api/File/Upload/Videos?offset={offset}&totalSize={totalSize}";
    }

    // MultipartFormDataContent quotes the part names, as a browser's FormData does
    private static MultipartFormDataContent Chunk(string fileName, byte[] bytes)
    {
        return new MultipartFormDataContent
        {
            { new StringContent(fileName), "fileName" },
            { new ByteArrayContent(bytes), "file", "blob" },
        };
    }
}
