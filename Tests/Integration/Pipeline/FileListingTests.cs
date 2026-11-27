using Backend.Tools;
using System.Net;
using System.Runtime.Versioning;
using System.Text.Json;
using Tests.Common.Tools;

namespace Tests.Integration.Pipeline;

// The file browser's requests: the categories an account may open, and the files and folders in one
[SupportedOSPlatform("windows")]
[Collection(MapsterGlobalSettingsCollection.Name)]
public class FileListingTests
{
    private const string Password = "correct horse";

    [Fact]
    public async Task GetCategories_AccountWithARole_ListsItsCategoriesAndTheOpenOnes()
    {
        await using TestBackend backend = await StartAsync();
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.GetAsync("/api/FileDirectory/GetCategories", TestContext.Current.CancellationToken);

        List<string?> paths = (await JsonResponses.ContentOf(response)).EnumerateArray()
            .Select(category => category.GetProperty("relativePath").GetString())
            .ToList();
        string?[] expectedPaths = ["Videos", "Public"];
        Assert.Equal(expectedPaths, paths);
    }

    [Fact]
    public async Task GetFileList_FolderTheAccountMayOpen_ListsItsFiles()
    {
        await using TestBackend backend = await StartAsync();
        string video = backend.Files.PathOf("Videos", "a.mp4");
        await File.WriteAllBytesAsync(video, [1, 2, 3], TestContext.Current.CancellationToken);
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.GetAsync("/api/File/GetFileList/Videos", TestContext.Current.CancellationToken);

        JsonElement file = Assert.Single((await JsonResponses.ContentOf(response)).EnumerateArray());
        Assert.Equal("a.mp4", file.GetProperty("name").GetString());
        Assert.Equal(".mp4", file.GetProperty("extension").GetString());
        Assert.Equal("Videos", file.GetProperty("subPath").GetString());
        Assert.Equal(EncryptionTools.GetMD5HashHexString(video), file.GetProperty("identifier").GetString());
        // UTC, marked with a "Z", so the browser doesn't read it as local time
        Assert.EndsWith("Z", file.GetProperty("createdAtUtc").GetString());
    }

    [Fact]
    public async Task GetDirectoryList_FolderTheAccountMayOpen_ListsItsFolders()
    {
        await using TestBackend backend = await StartAsync();
        _ = backend.Files.CreateFolder("Videos", "2024");
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.GetAsync("/api/File/GetDirectoryList/Videos", TestContext.Current.CancellationToken);

        JsonElement folder = Assert.Single((await JsonResponses.ContentOf(response)).EnumerateArray());
        Assert.Equal("2024", folder.GetProperty("name").GetString());
        Assert.Equal("Videos/2024", folder.GetProperty("subPath").GetString());
    }

    [Fact]
    public async Task GetFileList_MissingFolder_Answers404()
    {
        await using TestBackend backend = await StartAsync();
        using HttpClient client = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await client.GetAsync("/api/File/GetFileList/Videos/2099", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("This file or directory does not exist.", await JsonResponses.ErrorOf(response));
    }

    // "Videos" for Admin, "Family" for Family and "Public" for everyone; the admin account "kecske"
    private static async Task<TestBackend> StartAsync()
    {
        TestBackend backend = await TestBackend.StartAsync();
        backend.AddCategory("Videos", "Admin");
        backend.AddCategory("Family", "Family");
        backend.AddCategory("Public");
        _ = await backend.AddAccountAsync("kecske", Password, "Admin");
        return backend;
    }
}
