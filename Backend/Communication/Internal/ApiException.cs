namespace Backend.Communication.Internal;

// Its message reaches the client, so it must be safe to show; any other exception becomes a 500 with a general one
public class ApiException(int statusCode, string message, string? logReason = null) : Exception(message)
{
    public int StatusCode { get; } = statusCode;

    // For the log only, where one message stands for several causes on purpose
    public string? LogReason { get; } = logReason;
}
