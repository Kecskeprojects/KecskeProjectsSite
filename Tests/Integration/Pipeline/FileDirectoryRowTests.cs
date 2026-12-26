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
    [Fact]
    public async Task GetFileDirectoryRows_Admin_ListsThemAndMarksTheMissingOne()
    {
        await using TestBackend backend = await StartAsync();
        backend.FileDirectories.Add(new FileDirectory { Path = "Videos/Renamed" });
        using HttpClient admin = await backend.CreateLoggedInClientAsync("kecske");

        using HttpResponseMessage response = await admin.GetAsync("/api/FileDirectory/GetFileDirectoryRows", TestContext.Current.CancellationToken);

        List<JsonElement> rows = (await JsonResponses.ContentOfAsync(response)).EnumerateArray().ToList();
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
        using HttpClient admin = await backend.CreateLoggedInClientAsync("kecske");
        using HttpClient friend = await backend.CreateLoggedInClientAsync("anna");

        using HttpResponseMessage saved = await SaveAsync(admin, "New%20pictures", "Friends");
        string?[] shared = await CategoriesAsync(friend);
        using HttpResponseMessage removed = await admin.DeleteAsync("/api/FileDirectory/RemoveFileDirectoryRow/New%20pictures", TestContext.Current.CancellationToken);

        Assert.Equal("The folder has been saved.", await JsonResponses.MessageOfAsync(saved));
        Assert.Equal("New pictures", Assert.Single(shared));
        Assert.Equal("The folder has been removed from the list.", await JsonResponses.MessageOfAsync(removed));
        Assert.Empty(await CategoriesAsync(friend));
    }

    // As a browser sends a form in which no role is switched on: only the end of a multipart body
    [Fact]
    public async Task SaveFileDirectoryRow_WithoutRoles_LetsEveryAccountIn()
    {
        await using TestBackend backend = await StartAsync();
        using HttpClient admin = await backend.CreateLoggedInClientAsync("kecske");
        using HttpClient friend = await backend.CreateLoggedInClientAsync("anna");
        using StringContent emptyForm = new("--form--\r\n", Encoding.ASCII);
        emptyForm.Headers.ContentType = new("multipart/form-data") { Parameters = { new("boundary", "form") } };

        using HttpResponseMessage response = await admin.PutAsync("/api/FileDirectory/SaveFileDirectoryRow/Videos", emptyForm, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Videos", Assert.Single(await CategoriesAsync(friend)));
    }

    // So an admin's login doesn't map the drive: only the log tells them apart
    [Fact]
    public async Task SaveFileDirectoryRow_CategoryTheSettingsDontAllow_AnswersAsForAMissingOneAndLogsWhy()
    {
        await using TestBackend backend = await StartAsync();
        _ = backend.Files.CreateFileDirectory("Secret");
        using HttpClient admin = await backend.CreateLoggedInClientAsync("kecske");
        _ = backend.TakeLogEntries();

        using HttpResponseMessage notAllowed = await SaveAsync(admin, "Secret", "Friends");
        string logged = Assert.Single(backend.TakeLogEntries()).Content;
        using HttpResponseMessage missing = await SaveAsync(admin, "Missing", "Friends");

        Assert.Equal(HttpStatusCode.NotFound, notAllowed.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
        Assert.Equal(
            await missing.Content.ReadAsStringAsync(TestContext.Current.CancellationToken),
            await notAllowed.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        Assert.Contains("Reason: the path isn't inside a shared category that the settings allow", logged);
        Assert.Contains("PUT /FileDirectory/SaveFileDirectoryRow/Secret", logged);
        _ = Assert.Single(backend.FileDirectories);
    }

    // "Videos" for Family; the settings also allow "New pictures" and "Missing", but not "Secret"; "kecske" is an admin and "anna" a friend
    private static async Task<TestBackend> StartAsync()
    {
        TestBackend backend = await TestBackend.StartAsync(
            settings: new Dictionary<string, string?>
            {
                [$"{ConfigurationKeys.AllowedCategoriesKey}:0"] = "New pictures",
                [$"{ConfigurationKeys.AllowedCategoriesKey}:1"] = "Missing",
            });
        backend.Roles.AddRange([new Role { Name = "Family" }, new Role { Name = "Friends" }]);
        backend.ShareFileDirectory("Videos", "Family");
        _ = await backend.AddAccountAsync("kecske", "Admin");
        _ = await backend.AddAccountAsync("anna", "Friends");
        return backend;
    }

    private static async Task<HttpResponseMessage> SaveAsync(HttpClient client, string fileDirectoryPath, string roleName)
    {
        using FormUrlEncodedContent form = new([new("roles", roleName)]);
        return await client.PutAsync($"/api/FileDirectory/SaveFileDirectoryRow/{fileDirectoryPath}", form, TestContext.Current.CancellationToken);
    }

    private static async Task<string?[]> CategoriesAsync(HttpClient client)
    {
        using HttpResponseMessage response = await client.GetAsync("/api/FileDirectory/GetCategories", TestContext.Current.CancellationToken);
        JsonElement categories = await JsonResponses.ContentOfAsync(response);
        return categories.EnumerateArray().Select(category => category.GetProperty("path").GetString()).ToArray();
    }
}
