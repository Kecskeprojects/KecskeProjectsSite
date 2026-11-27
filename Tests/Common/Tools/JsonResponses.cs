using System.Text.Json;

namespace Tests.Common.Tools;

// Reads the GenericResponse body ({ error, message, content }, camelCase) the backend answers with
internal static class JsonResponses
{
    public static async Task<string?> ErrorOf(HttpResponseMessage response)
    {
        using JsonDocument body = await ReadAsync(response);
        return body.RootElement.GetProperty("error").GetString();
    }

    public static async Task<string?> MessageOf(HttpResponseMessage response)
    {
        using JsonDocument body = await ReadAsync(response);
        return body.RootElement.GetProperty("message").GetString();
    }

    public static async Task<JsonElement> ContentOf(HttpResponseMessage response)
    {
        using JsonDocument body = await ReadAsync(response);
        return body.RootElement.GetProperty("content").Clone();
    }

    private static async Task<JsonDocument> ReadAsync(HttpResponseMessage response)
    {
        string text = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        return JsonDocument.Parse(text);
    }
}
