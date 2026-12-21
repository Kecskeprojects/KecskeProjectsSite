using Backend.Tools;
using System.Net;
using System.Text.Json;
using Tests.Common.Tools;

namespace Tests.Integration.Pipeline;

// The file browser's requests: the categories an account may access, and the file directories and files in one
[Collection(MapsterGlobalSettingsCollection.Name)]
public class FileListingTests
{
    private const string Password = "correct horse";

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
        using HttpResponseMessage otherSpelling = await client.GetAsync("/api/File/GetFileList/Public/Private.", TestContext.Current.CancellationToken);

        Assert.Empty((await JsonResponses.ContentOf(list)).EnumerateArray());
        Assert.Equal(HttpStatusCode.Forbidden, fileDirectory.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, otherSpelling.StatusCode);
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
        Assert.Equal(EncryptionTools.GetMD5HashHexString(video), file.GetProperty("identifier").GetString());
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
    public async Task GetFileList_MissingFileDirectory_Answers404()
    {
        await using TestBackend backend = await StartAsync();
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.GetAsync("/api/File/GetFileList/Videos/2099", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("This file or directory does not exist.", await JsonResponses.ErrorOf(response));
    }

    // "Videos" for Admin, "Family" for Family and "Public" for everyone; "kecske" is an admin and "anna" is in the family
    private static async Task<TestBackend> StartAsync()
    {
        TestBackend backend = await TestBackend.StartAsync();
        backend.ShareFileDirectory("Videos", "Admin");
        backend.ShareFileDirectory("Family", "Family");
        backend.ShareFileDirectory("Public");
        _ = await backend.AddAccountAsync("kecske", Password, "Admin");
        _ = await backend.AddAccountAsync("anna", Password, "Family");
        return backend;
    }
}
