using Backend.Communication.Internal;
using Backend.Communication.Outgoing;
using Backend.Tools;
using DatabaseORM.Communication.Exceptions;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Backend.CustomAttributes;

[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method, Inherited = true)]
// This filter attribute logs exceptions that occur during the execution of an action method and returns a standardized error response.
// Only the message of an ApiException or a DatabaseORM ServiceException reaches the client, with the status code from GetClientStatusCode.
// An ApiException's reason, and who sent the request, are only logged.
// Any other exception becomes a 500 with a generic message, because its message can contain internal details (paths, SQL, COM errors).
public class ErrorLoggingFilterAttribute : ExceptionFilterAttribute
{
    private const string GenericErrorMessage = "An unexpected error occurred.";

    public override void OnException(ExceptionContext context)
    {
        // The browser dropped the request, such as by leaving the page: no error, and nobody waits for the answer
        if (context.Exception is OperationCanceledException && context.HttpContext.RequestAborted.IsCancellationRequested)
        {
            context.Result = new StatusCodeResult(StatusCodes.Status499ClientClosedRequest);
            return;
        }

        ILogger<ErrorLoggingFilterAttribute>? logger = context.HttpContext.RequestServices.GetService<ILogger<ErrorLoggingFilterAttribute>>();
        HttpRequest request = context.HttpContext.Request;
        string caller = ClaimsPrincipalTools.DescribeCaller(context.HttpContext);

        int statusCode;
        string message;
        if (GetClientStatusCode(context.Exception) is int clientStatusCode)
        {
            statusCode = clientStatusCode;
            message = context.Exception.Message;
            string reason = context.Exception is ApiException { LogReason: string logReason } ? $"\nReason: {logReason}" : "";

            logger?.LogWarning(
                "A request was rejected: {Message}{Reason}\nWith status code: {StatusCode}\nWith request: {Method} {Path}\nFrom: {Caller}",
                message,
                reason,
                statusCode,
                request.Method,
                request.Path,
                caller);
        }
        else
        {
            statusCode = StatusCodes.Status500InternalServerError;
            message = GenericErrorMessage;

            logger?.LogError(
                context.Exception,
                "An error occurred in the request.\nWith status code: {StatusCode}\nWith request: {Method} {Path}\nFrom: {Caller}",
                statusCode,
                request.Method,
                request.Path,
                caller);
        }

        context.Result = new ObjectResult(new GenericResponse(message, isError: true))
        {
            StatusCode = statusCode,
            ContentTypes = { "application/json" }
        };
    }

    // The status code for exceptions whose message is safe to show to the client, null for any other exception
    private static int? GetClientStatusCode(Exception exception)
    {
        return exception switch
        {
            ApiException apiException => apiException.StatusCode,
            NotFoundException => StatusCodes.Status404NotFound,
            ConflictException => StatusCodes.Status409Conflict,
            InvalidSecretException => StatusCodes.Status400BadRequest,
            // A new ServiceException subclass without its own mapping above
            ServiceException => StatusCodes.Status400BadRequest,
            _ => null
        };
    }
}
