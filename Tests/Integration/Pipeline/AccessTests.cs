using Microsoft.AspNetCore.Routing;
using System.Net;
using System.Text.RegularExpressions;
using Tests.Common.Tools;

namespace Tests.Integration.Pipeline;

// Who may call each address the app answers: everyone, every login, or else only an admin. So a new action without the
// right [Authorize] fails here, until it is added to one of the two lists on purpose
[Collection(MapsterGlobalSettingsCollection.Name)]
public partial class AccessTests
{
    private const string Password = "correct horse";

    // A 1 stands for each parameter in the path
    private static readonly string[] forEveryone =
    [
        "GET /",
        "POST /Account/Login",
        "POST /Account/Logout",
        "POST /Account/Register",
        "PUT /Account/ResetPassword",
    ];

    private static readonly string[] forEveryLogin =
    [
        "GET /Account/GetLoggedInAccount",
        "PUT /Account/ChangePassword",
        "PUT /Account/GenerateOwnSecretKey",
        "GET /File/GetFileDirectoryList/1",
        "GET /File/GetFileList/1",
        "GET /File/GetSingle/1",
        "HEAD /File/GetSingle/1",
        "GET /File/GetThumbnail/1",
        "POST /File/Upload/1",
        "GET /FileDirectory/GetCategories",
    ];

    [Fact]
    public async Task EveryAction_WithoutTheLoginItNeeds_IsRefused()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        _ = await backend.AddAccountAsync("anna", Password, "Family");
        using HttpClient visitor = backend.CreateClient();
        using HttpClient friend = await backend.CreateLoggedInClientAsync("anna", Password);
        List<string> actions = GetActions(backend);

        // A renamed one mustn't stay in the lists
        Assert.Empty(forEveryone.Concat(forEveryLogin).Except(actions));

        foreach (string action in actions.Except(forEveryone))
        {
            Assert.Equal((action, HttpStatusCode.Unauthorized), (action, await SendAsync(visitor, action)));
        }

        foreach (string action in actions.Except(forEveryone).Except(forEveryLogin))
        {
            Assert.Equal((action, HttpStatusCode.Forbidden), (action, await SendAsync(friend, action)));
        }
    }

    private static List<string> GetActions(TestBackend backend)
    {
        return backend.Endpoints
            .OfType<RouteEndpoint>()
            .SelectMany(endpoint => endpoint.Metadata.GetRequiredMetadata<IHttpMethodMetadata>().HttpMethods
                .Select(method => $"{method} /{PathParameter().Replace(endpoint.RoutePattern.RawText!, "1").TrimStart('/')}"))
            .ToList();
    }

    private static async Task<HttpStatusCode> SendAsync(HttpClient client, string action)
    {
        string[] parts = action.Split(' ');
        using HttpRequestMessage request = new(new HttpMethod(parts[0]), $"/api{parts[1]}");
        using HttpResponseMessage response = await client.SendAsync(request, TestContext.Current.CancellationToken);
        return response.StatusCode;
    }

    [GeneratedRegex(@"\{[^}]*\}")]
    private static partial Regex PathParameter();
}
