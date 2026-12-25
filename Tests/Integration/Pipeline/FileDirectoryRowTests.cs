using DatabaseORM.Constants;
using DatabaseORM.Model;
using System.Net;
using System.Text;
using System.Text.Json;
using Tests.Common.Tools;

namespace Tests.Integration.Pipeline;

// The requests of the admin's page for the shared folders: list the rows, save one, and remove one
[Collection(MapsterGlobalSettingsCollection.Name)]
public class FileDirectoryRowTests
{
    private const string Password = "correct horse";

    [Fact]
    public async Task GetFileDirectoryRows_Admin_ListsThemAndMarksTheMissingOne()
    {
        await using TestBackend backend = await StartAsync();
        backend.FileDirectories.Add(new FileDirectory { Path = "Videos/Renamed" });
        using HttpClient admin = await backend.CreateLoggedInClientAsync("kecske", Password);

        using HttpResponseMessage response = await admin.GetAsync("/api/File/GetFileDirectoryRows", TestContext.Current.CancellationToken);

        List<JsonElement> rows = (await JsonResponses.ContentOf(response)).EnumerateArray().ToList();
        Assert.Equal(["Videos", "Videos/Renamed"], rows.Select(row => row.GetProperty("path").GetString()));
        Assert.Equal(["""["Family"]""", "[]"], rows.Select(row => row.GetProperty("roles").GetRawText()));
        Assert.Equal([false, true], rows.Select(row => row.GetProperty("isMissing").GetBoolean()));
    }

    // The whole way: an account sees the new category, until it is removed again
    [Fact]
    public async Task SaveAndRemoveFileDirectoryRow_NewCategory_SharesItAndStops()
    {
        await using TestBackend backend = await StartAsync();
        _ = backend.Files.CreateFileDirectory("New pictures");
        using HttpClient admin = await backend.CreateLoggedInClientAsync("kecske", Password);
        using HttpClient friend = await backend.CreateLoggedInClientAsync("anna", Password);

        using HttpResponseMessage saved = await SaveAsync(admin, "New%20pictures", "Friends");
        string?[] shared = await CategoriesAsync(friend);
        using HttpResponseMessage removed = await admin.DeleteAsync("/api/File/RemoveFileDirectoryRow/New%20pictures", TestContext.Current.CancellationToken);

        Assert.Equal("The folder has been saved.", await JsonResponses.MessageOf(saved));
        Assert.Equal("New pictures", Assert.Single(shared));
        Assert.Equal("The folder has been removed from the list.", await JsonResponses.MessageOf(removed));
        Assert.Empty(await CategoriesAsync(friend));
    }

    // As a browser sends a form in which no role is switched on: only the end of a multipart body
    [Fact]
    public async Task SaveFileDirectoryRow_WithoutRoles_LetsEveryAccountIn()
    {
        await using TestBackend backend = await StartAsync();
        using HttpClient admin = await backend.CreateLoggedInClientAsync("kecske", Password);
        using HttpClient friend = await backend.CreateLoggedInClientAsync("anna", Password);
        using StringContent emptyForm = new("--form--\r\n", Encoding.ASCII);
        emptyForm.Headers.ContentType = new("multipart/form-data") { Parameters = { new("boundary", "form") } };

        using HttpResponseMessage response = await admin.PutAsync("/api/File/SaveFileDirectoryRow/Videos", emptyForm, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Videos", Assert.Single(await CategoriesAsync(friend)));
    }

    // So an admin's login doesn't map the drive: only the log tells them apart
    [Fact]
    public async Task SaveFileDirectoryRow_ForbiddenCategory_AnswersAsForAMissingOneAndLogsWhy()
    {
        await using TestBackend backend = await StartAsync();
        _ = backend.Files.CreateFileDirectory("Secret");
        using HttpClient admin = await backend.CreateLoggedInClientAsync("kecske", Password);
        _ = backend.TakeLogEntries();

        using HttpResponseMessage forbidden = await SaveAsync(admin, "Secret", "Friends");
        string logged = Assert.Single(backend.TakeLogEntries()).Content;
        using HttpResponseMessage missing = await SaveAsync(admin, "Missing", "Friends");

        Assert.Equal(HttpStatusCode.NotFound, forbidden.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
        Assert.Equal(
            await missing.Content.ReadAsStringAsync(TestContext.Current.CancellationToken),
            await forbidden.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        Assert.Contains("Reason: the category is a forbidden one", logged);
        Assert.Contains("PUT /File/SaveFileDirectoryRow/Secret", logged);
        _ = Assert.Single(backend.FileDirectories);
    }

    [Theory]
    [InlineData("GET", "GetFileDirectoryRows")]
    [InlineData("PUT", "SaveFileDirectoryRow/Videos")]
    [InlineData("DELETE", "RemoveFileDirectoryRow/Videos")]
    public async Task FileDirectoryRows_NotAdmin_Answers403(string method, string address)
    {
        await using TestBackend backend = await StartAsync();
        using HttpClient friend = await backend.CreateLoggedInClientAsync("anna", Password);
        using HttpRequestMessage request = new(new HttpMethod(method), $"/api/File/{address}");

        using HttpResponseMessage response = await friend.SendAsync(request, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    // "Videos" for Family, with "Secret" forbidden; "kecske" is an admin and "anna" a friend
    private static async Task<TestBackend> StartAsync()
    {
        TestBackend backend = await TestBackend.StartAsync(
            settings: new Dictionary<string, string?> { [$"{ConfigurationKeys.ForbiddenCategoriesKey}:0"] = "Secret" });
        backend.Roles.AddRange([new Role { Name = "Family" }, new Role { Name = "Friends" }]);
        backend.ShareFileDirectory("Videos", "Family");
        _ = await backend.AddAccountAsync("kecske", Password, "Admin");
        _ = await backend.AddAccountAsync("anna", Password, "Friends");
        return backend;
    }

    private static async Task<HttpResponseMessage> SaveAsync(HttpClient client, string fileDirectoryPath, string roleName)
    {
        using FormUrlEncodedContent form = new([new("roles", roleName)]);
        return await client.PutAsync($"/api/File/SaveFileDirectoryRow/{fileDirectoryPath}", form, TestContext.Current.CancellationToken);
    }

    private static async Task<string?[]> CategoriesAsync(HttpClient client)
    {
        using HttpResponseMessage response = await client.GetAsync("/api/File/GetCategories", TestContext.Current.CancellationToken);
        JsonElement categories = await JsonResponses.ContentOf(response);
        return categories.EnumerateArray().Select(category => category.GetProperty("path").GetString()).ToArray();
    }
}
