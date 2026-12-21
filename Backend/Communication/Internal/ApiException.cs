namespace Backend.Communication.Internal;

/// <summary>
/// An exception whose message is safe to show to the client.
/// ErrorLoggingFilterAttribute returns its message with its status code, and only logs its reason. DatabaseORM's ServiceException subclasses
/// are the counterpart for the service layer, which doesn't know HTTP status codes; the filter maps them.
/// Any other exception becomes a 500 with a generic message, so internal details don't leak.
/// </summary>
public class ApiException(int statusCode, string message, string? logReason = null) : Exception(message)
{
    public int StatusCode { get; } = statusCode;

    // What really happened, for the log only, where one message stands for several causes on purpose
    public string? LogReason { get; } = logReason;
}
