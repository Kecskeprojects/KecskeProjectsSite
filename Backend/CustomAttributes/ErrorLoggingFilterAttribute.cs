using Backend.Communication.Internal;
using Backend.Communication.Outgoing;
using Backend.Tools;
using DatabaseORM.Communication.Exceptions;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Backend.CustomAttributes;

[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method, Inherited = true)]
// Only an ApiException's or a ServiceException's message reaches the client: any other can hold internal details (paths, SQL)
public class ErrorLoggingFilterAttribute : ExceptionFilterAttribute
{
    public override void OnException(ExceptionContext context)
    {
        // The browser dropped the request: no error, and nobody waits for the answer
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
            string? logReason = (context.Exception as ApiException)?.LogReason;
            string reason = logReason is null ? "" : $"\nReason: {logReason}";

            logger?.LogWarning($"A request was rejected: {message}{reason}\nWith status code: {statusCode}\nWith request: {request.Method} {request.Path}\nFrom: {caller}");
        }
        else
        {
            statusCode = StatusCodes.Status500InternalServerError;
            message = "An unexpected error occurred.";

            logger?.LogError(context.Exception, $"An error occurred in the request.\nWith status code: {statusCode}\nWith request: {request.Method} {request.Path}\nFrom: {caller}");
        }

        context.Result = new ObjectResult(new GenericResponse(message, isError: true))
        {
            StatusCode = statusCode,
            ContentTypes = { "application/json" }
        };
    }

    // Null if the client must not see the message
    private static int? GetClientStatusCode(Exception exception)
    {
        return exception switch
        {
            ApiException apiException => apiException.StatusCode,
            NotFoundException => StatusCodes.Status404NotFound,
            ConflictException => StatusCodes.Status409Conflict,
            InvalidSecretException => StatusCodes.Status400BadRequest,
            AdminAccountException => StatusCodes.Status400BadRequest,
            // A new ServiceException subclass without its own mapping above
            ServiceException => StatusCodes.Status400BadRequest,
            _ => null
        };
    }
}
