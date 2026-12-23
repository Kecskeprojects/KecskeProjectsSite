using Backend.Communication.Internal;
using Backend.Communication.Outgoing;
using Backend.CustomAttributes;
using DatabaseORM.Communication.Exceptions;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using NSubstitute;
using System.Text.Json;

namespace Tests.Unit.Backend.CustomAttributes;

// Only the message of an ApiException or a ServiceException may reach the client; any other exception's message can hold
// internal details (paths, SQL, COM errors), so it becomes a 500 with a generic message
public class ErrorLoggingFilterAttributeTests
{
    private const string GenericErrorMessage = "An unexpected error occurred.";

    private static readonly IServiceProvider noServices = new ServiceCollection().BuildServiceProvider();

    [Fact]
    public void OnException_ApiException_ReturnsItsStatusAndMessage()
    {
        ObjectResult result = Filter(new ApiException(StatusCodes.Status409Conflict, "File 'a.mp4' already exists."));

        Assert.Equal(StatusCodes.Status409Conflict, result.StatusCode);
        AssertError("File 'a.mp4' already exists.", result);
    }

    // The reason may tell what the message keeps from the client on purpose, so only the log gets it
    [Fact]
    public void OnException_ApiExceptionWithALogReason_ReturnsOnlyItsMessage()
    {
        ObjectResult result = Filter(new ApiException(StatusCodes.Status404NotFound, "Not here.", "the roles of 'Videos/Private' don't let the account in"));

        Assert.Equal(StatusCodes.Status404NotFound, result.StatusCode);
        AssertError("Not here.", result);
        Assert.DoesNotContain("Videos/Private", JsonSerializer.Serialize(result.Value), StringComparison.Ordinal);
    }

    [Fact]
    public void OnException_NotFoundException_Returns404WithItsMessage()
    {
        ObjectResult result = Filter(new NotFoundException("Account with that ID doesn't exist."));

        Assert.Equal(StatusCodes.Status404NotFound, result.StatusCode);
        AssertError("Account with that ID doesn't exist.", result);
    }

    [Fact]
    public void OnException_ConflictException_Returns409WithItsMessage()
    {
        ObjectResult result = Filter(new ConflictException("Username already exists."));

        Assert.Equal(StatusCodes.Status409Conflict, result.StatusCode);
        AssertError("Username already exists.", result);
    }

    // Not 401: the frontend treats a 401 as an expired session and redirects to the login page
    [Fact]
    public void OnException_InvalidSecretException_Returns400WithItsMessage()
    {
        ObjectResult result = Filter(new InvalidSecretException("Key is incorrect."));

        Assert.Equal(StatusCodes.Status400BadRequest, result.StatusCode);
        AssertError("Key is incorrect.", result);
    }

    [Fact]
    public void OnException_ServiceExceptionWithoutItsOwnMapping_Returns400WithItsMessage()
    {
        ObjectResult result = Filter(new UnmappedServiceException("Something the user should read."));

        Assert.Equal(StatusCodes.Status400BadRequest, result.StatusCode);
        AssertError("Something the user should read.", result);
    }

    [Fact]
    public void OnException_OtherException_Returns500WithoutItsMessage()
    {
        ObjectResult result = Filter(new InvalidOperationException("Invalid column name 'Password' in SELECT * FROM Account"));

        Assert.Equal(StatusCodes.Status500InternalServerError, result.StatusCode);
        AssertError(GenericErrorMessage, result);
    }

    [Fact]
    public void OnException_ExceptionWithAPathInItsMessage_Returns500WithoutIt()
    {
        ObjectResult result = Filter(new IOException(@"The process cannot access the file 'D:\Shared\Videos\a.mp4'."));

        Assert.Equal(StatusCodes.Status500InternalServerError, result.StatusCode);
        AssertError(GenericErrorMessage, result);
    }

    [Fact]
    public void OnException_AnyException_AnswersWithJson()
    {
        ObjectResult result = Filter(new InvalidOperationException());

        Assert.Contains("application/json", result.ContentTypes);
    }

    // Leaving a page drops the requests it is waiting for
    [Fact]
    public void OnException_RequestDroppedByTheBrowser_IsNoError()
    {
        ILogger<ErrorLoggingFilterAttribute> logger = Substitute.For<ILogger<ErrorLoggingFilterAttribute>>();
        DefaultHttpContext httpContext = new()
        {
            RequestServices = new ServiceCollection().AddSingleton(logger).BuildServiceProvider(),
            RequestAborted = new CancellationToken(canceled: true)
        };
        ExceptionContext context = new(new ActionContext(httpContext, new RouteData(), new ActionDescriptor()), [])
        {
            Exception = new TaskCanceledException()
        };

        new ErrorLoggingFilterAttribute().OnException(context);

        Assert.Equal(StatusCodes.Status499ClientClosedRequest, Assert.IsType<StatusCodeResult>(context.Result).StatusCode);
        Assert.Empty(logger.ReceivedCalls());
    }

    // Such as a database command that took too long, while the browser still waits
    [Fact]
    public void OnException_CanceledWhileTheBrowserWaits_Returns500()
    {
        ObjectResult result = Filter(new TaskCanceledException());

        Assert.Equal(StatusCodes.Status500InternalServerError, result.StatusCode);
    }

    private static ObjectResult Filter(Exception exception)
    {
        DefaultHttpContext httpContext = new() { RequestServices = noServices };
        ExceptionContext context = new(new ActionContext(httpContext, new RouteData(), new ActionDescriptor()), [])
        {
            Exception = exception
        };

        new ErrorLoggingFilterAttribute().OnException(context);

        return Assert.IsType<ObjectResult>(context.Result);
    }

    private static void AssertError(string expectedError, ObjectResult result)
    {
        GenericResponse response = Assert.IsType<GenericResponse>(result.Value);
        Assert.Equal(expectedError, response.Error);
        Assert.Null(response.Message);
    }

    private sealed class UnmappedServiceException(string message) : ServiceException(message);
}
