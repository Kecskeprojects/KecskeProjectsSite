using Backend.Controllers;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.AspNetCore.Mvc.Controllers;
using System.Net;
using System.Net.Http.Headers;
using Tests.Common.Tools;

namespace Tests.Integration.Pipeline;

// POST Upload/{path}?offset=...&totalSize=... with one chunk of one file per request, as FileService.Upload sends it: a
// multipart body with the "fileName" field before the file part
[Collection(MapsterGlobalSettingsCollection.Name)]
public class FileUploadTests
{
    private const string Password = "correct horse";

    private static readonly byte[] bytes = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

    [Fact]
    public async Task Upload_TwoChunks_SavesTheFileAfterTheSecond()
    {
        await using TestBackend backend = await StartWithVideosAsync();
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage first = await client.PostAsync(UploadUrl(0, 10), Chunk("a.bin", bytes[..5]), TestContext.Current.CancellationToken);
        using HttpResponseMessage second = await client.PostAsync(UploadUrl(5, 10), Chunk("a.bin", bytes[5..]), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        Assert.Equal("Part of the file received.", await JsonResponses.MessageOf(first));
        Assert.Equal(HttpStatusCode.OK, second.StatusCode);
        Assert.Equal("File uploaded.", await JsonResponses.MessageOf(second));
        Assert.Equal(bytes, await File.ReadAllBytesAsync(backend.Files.PathOf("Videos", "a.bin"), TestContext.Current.CancellationToken));
    }

    [Fact]
    public async Task Upload_ChunkOutOfOrder_Answers409()
    {
        await using TestBackend backend = await StartWithVideosAsync();
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.PostAsync(UploadUrl(5, 10), Chunk("a.bin", bytes[5..]), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(ConflictMessage("a.bin"), await JsonResponses.ErrorOf(response));
    }

    // The answer doesn't tell a file the account can see from one it can't; the log does
    [Fact]
    public async Task Upload_NameOfAHiddenFile_AnswersAsForAVisibleOneAndLogsWhichItIs()
    {
        await using TestBackend backend = await StartWithVideosAsync();
        DateTime lastWriteUtc = new(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc);
        _ = backend.Files.CreateFile(FileAttributes.Normal, lastWriteUtc, "Videos", "a.bin");
        _ = backend.Files.CreateFile(FileAttributes.Hidden, lastWriteUtc, "Videos", "desktop.ini");
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);
        _ = backend.TakeLogEntries();

        using HttpResponseMessage visible = await client.PostAsync(UploadUrl(0, 10), Chunk("a.bin", bytes), TestContext.Current.CancellationToken);
        using HttpResponseMessage hidden = await client.PostAsync(UploadUrl(0, 10), Chunk("desktop.ini", bytes), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Conflict, visible.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, hidden.StatusCode);
        Assert.Equal(ConflictMessage("a.bin"), await JsonResponses.ErrorOf(visible));
        Assert.Equal(ConflictMessage("desktop.ini"), await JsonResponses.ErrorOf(hidden));
        // TestServer also warns that it has no request size limit to lift
        Assert.Collection(
            backend.TakeLogEntries().Where(entry => entry.Content.Contains("A request was rejected", StringComparison.Ordinal)),
            entry => Assert.Contains("Reason: a file has this name", entry.Content),
            entry => Assert.Contains("Reason: a hidden or system file has this name", entry.Content));
    }

    [Fact]
    public async Task Upload_WithoutTotalSize_Answers400()
    {
        await using TestBackend backend = await StartWithVideosAsync();
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.PostAsync("/api/File/Upload/Videos?offset=0", Chunk("a.bin", bytes), TestContext.Current.CancellationToken);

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
        using ByteArrayContent body = new(bytes);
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

        using HttpResponseMessage response = await client.PostAsync(UploadUrl(0, 10), Chunk("a.bin", bytes), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Empty(Directory.EnumerateFileSystemEntries(backend.Files.PathOf("Videos")));
    }

    // Under IIS, ASP.NET Core refuses a body over 30,000,000 bytes unless the action lifts its limit, whatever the
    // web.config allows; the deployed web.config's maxAllowedContentLength is meant to be the only limit
    [Fact]
    public async Task Upload_Endpoint_HasNoRequestSizeLimitOfItsOwn()
    {
        await using TestBackend backend = await TestBackend.StartAsync();

        Endpoint upload = Assert.Single(backend.Endpoints,
            endpoint => endpoint.Metadata.GetMetadata<ControllerActionDescriptor>()?.ActionName == nameof(FileController.Upload));
        IRequestSizeLimitMetadata? limit = upload.Metadata.GetMetadata<IRequestSizeLimitMetadata>();

        Assert.NotNull(limit);
        Assert.Null(limit.MaxRequestBodySize);
    }

    // "Videos" for the Admin role, and the admin account "kecske"
    private static async Task<TestBackend> StartWithVideosAsync()
    {
        TestBackend backend = await TestBackend.StartAsync();
        backend.ShareFileDirectory("Videos", "Admin");
        _ = await backend.AddAccountAsync("kecske", Password, "Admin");
        return backend;
    }

    // The one answer for every clash of an upload
    private static string ConflictMessage(string fileName)
    {
        return $"'{fileName}' can't be saved here: its name may be taken, or its upload was interrupted. Try another name, or upload it again.";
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
