using Backend.Communication.Internal;
using Microsoft.Extensions.Logging;
using System.Net;
using System.Text.Json;
using Tests.Common.Tools;

namespace Tests.Integration.Pipeline;

// The file browser's requests: the categories an account may access, and the file directories and files in one
[Collection(MapsterGlobalSettingsCollection.Name)]
public class FileListingTests
{
    private const string Password = "correct horse";

    private const string NoAccessMessage = "This file or directory does not exist, or you have no access to it.";

    [Fact]
    public async Task GetCategories_AccountWithARole_ListsItsCategoriesAndTheOnesWithoutRoles()
    {
        await using TestBackend backend = await StartAsync();
        _ = backend.Files.CreateFileDirectory("Family", "2024");
        using HttpClient client = await backend.CreateLoggedInClientAsync("anna", Password);

        using HttpResponseMessage response = await client.GetAsync("/api/File/GetCategories", TestContext.Current.CancellationToken);

        List<JsonElement> categories = (await JsonResponses.ContentOf(response)).EnumerateArray().ToList();
        Assert.Equal(["Family", "Public"], categories.Select(category => category.GetProperty("path").GetString()));
        Assert.Equal([1, 0], categories.Select(category => category.GetProperty("itemCount").GetInt32()));
        Assert.Equal(["""["Family"]""", "[]"], categories.Select(category => category.GetProperty("roles").GetRawText()));
    }

    // The whole way, from the rows to the answers: the file directory isn't in the list, and its own address is refused
    [Fact]
    public async Task RestrictedFileDirectoryInAnAccessibleCategory_IsNeitherListedNorAccessible()
    {
        await using TestBackend backend = await StartAsync();
        backend.ShareFileDirectory("Public/Private", "Admin");
        using HttpClient client = await backend.CreateLoggedInClientAsync("anna", Password);

        using HttpResponseMessage list = await client.GetAsync("/api/File/GetFileDirectoryList/Public", TestContext.Current.CancellationToken);
        using HttpResponseMessage fileDirectory = await client.GetAsync("/api/File/GetFileList/Public/Private", TestContext.Current.CancellationToken);

        Assert.Empty((await JsonResponses.ContentOf(list)).EnumerateArray());
        Assert.Equal(HttpStatusCode.NotFound, fileDirectory.StatusCode);
    }

    // Whatever keeps the account out, the answer is the one for a file directory that doesn't exist, so typed paths map nothing out
    [Fact]
    public async Task GetFileList_AnythingTheAccountCantAccess_AnswersAsAMissingFileDirectory()
    {
        await using TestBackend backend = await StartAsync();
        backend.ShareFileDirectory("Public/Private", "Admin");
        _ = backend.Files.CreateFileDirectory("Elsewhere");
        _ = backend.Files.CreateFileDirectory("Public", ".thumbnails");
        File.SetAttributes(backend.Files.PathOf("Public", ".thumbnails"), FileAttributes.Directory | FileAttributes.Hidden);
        using HttpClient client = await backend.CreateLoggedInClientAsync("anna", Password);

        (HttpStatusCode Status, string Body) missing = await AnswerToAsync(client, "Public/Missing");

        Assert.Equal(HttpStatusCode.NotFound, missing.Status);
        Assert.Equal(missing, await AnswerToAsync(client, "Public/Private"));
        Assert.Equal(missing, await AnswerToAsync(client, "Public/Private."));
        Assert.Equal(missing, await AnswerToAsync(client, "Public/.thumbnails"));
        Assert.Equal(missing, await AnswerToAsync(client, "Videos"));
        Assert.Equal(missing, await AnswerToAsync(client, "Elsewhere"));
    }

    // The answer tells nothing, so the log is where the owner sees who tried which path, and why it was refused
    [Fact]
    public async Task GetFileList_RestrictedFileDirectory_LogsWhoAskedAndWhy()
    {
        await using TestBackend backend = await StartAsync(IPAddress.Parse("203.0.113.7"));
        backend.ShareFileDirectory("Public/Private", "Admin");
        using HttpClient client = await backend.CreateLoggedInClientAsync("anna", Password);
        _ = backend.TakeLogEntries();

        using HttpResponseMessage response = await client.GetAsync("/api/File/GetFileList/Public/Private", TestContext.Current.CancellationToken);

        Log entry = Assert.Single(backend.TakeLogEntries());
        Assert.Equal(LogLevel.Warning, entry.Level);
        Assert.Contains("Reason: the roles of 'Public/Private' don't let the account in", entry.Content);
        Assert.Contains("GET /api/File/GetFileList/Public/Private", entry.Content);
        Assert.Contains("From: 'anna' (account 2) at 203.0.113.7", entry.Content);
    }

    [Fact]
    public async Task GetFileList_FileDirectoryTheAccountCanAccess_ListsItsFiles()
    {
        await using TestBackend backend = await StartAsync();
        string video = backend.Files.PathOf("Videos", "a.mp4");
        await File.WriteAllBytesAsync(video, [1, 2, 3], TestContext.Current.CancellationToken);
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.GetAsync("/api/File/GetFileList/Videos", TestContext.Current.CancellationToken);

        JsonElement file = Assert.Single((await JsonResponses.ContentOf(response)).EnumerateArray());
        Assert.Equal("a.mp4", file.GetProperty("name").GetString());
        Assert.Equal(".mp4", file.GetProperty("extension").GetString());
        Assert.Equal("Videos", file.GetProperty("fileDirectoryPath").GetString());
        Assert.Equal(3, file.GetProperty("sizeInBytes").GetInt64());
        // UTC, marked with a "Z", so the browser doesn't read it as local time
        Assert.EndsWith("Z", file.GetProperty("createdAtUtc").GetString());
    }

    [Fact]
    public async Task GetFileDirectoryList_FileDirectoryTheAccountCanAccess_ListsItsFileDirectories()
    {
        await using TestBackend backend = await StartAsync();
        _ = backend.Files.CreateFileDirectory("Videos", "2024", "Summer");
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.GetAsync("/api/File/GetFileDirectoryList/Videos", TestContext.Current.CancellationToken);

        JsonElement fileDirectory = Assert.Single((await JsonResponses.ContentOf(response)).EnumerateArray());
        Assert.Equal("2024", fileDirectory.GetProperty("name").GetString());
        Assert.Equal("Videos/2024", fileDirectory.GetProperty("path").GetString());
        Assert.Equal(1, fileDirectory.GetProperty("itemCount").GetInt32());
        Assert.EndsWith("Z", fileDirectory.GetProperty("createdAtUtc").GetString());
    }

    [Fact]
    public async Task GetFileList_WithoutAPath_Answers400()
    {
        await using TestBackend backend = await StartAsync();
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.GetAsync("/api/File/GetFileList", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("The fileDirectoryPath field is required.", await JsonResponses.ErrorOf(response));
    }

    [Fact]
    public async Task GetFileList_MissingFileDirectory_Answers404()
    {
        await using TestBackend backend = await StartAsync();
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.GetAsync("/api/File/GetFileList/Videos/2099", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(NoAccessMessage, await JsonResponses.ErrorOf(response));
    }

    // "Videos" for Admin, "Family" for Family and "Public" for everyone; "kecske" is an admin and "anna" is in the family
    private static async Task<TestBackend> StartAsync(IPAddress? remoteIpAddress = null)
    {
        TestBackend backend = await TestBackend.StartAsync(remoteIpAddress: remoteIpAddress);
        backend.ShareFileDirectory("Videos", "Admin");
        backend.ShareFileDirectory("Family", "Family");
        backend.ShareFileDirectory("Public");
        _ = await backend.AddAccountAsync("kecske", Password, "Admin");
        _ = await backend.AddAccountAsync("anna", Password, "Family");
        return backend;
    }

    // The status and the body of GetFileList's answer for a path
    private static async Task<(HttpStatusCode Status, string Body)> AnswerToAsync(HttpClient client, string fileDirectoryPath)
    {
        using HttpResponseMessage response = await client.GetAsync($"/api/File/GetFileList/{fileDirectoryPath}", TestContext.Current.CancellationToken);
        return (response.StatusCode, await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }
}
