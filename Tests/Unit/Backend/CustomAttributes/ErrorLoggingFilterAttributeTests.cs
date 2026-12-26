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
    public void OnException_ExceptionForTheUser_ReturnsItsStatusAndMessage()
    {
        AssertAnswer(StatusCodes.Status409Conflict, "File 'a.mp4' already exists.", new ApiException(StatusCodes.Status409Conflict, "File 'a.mp4' already exists."));
        AssertAnswer(StatusCodes.Status404NotFound, "No such account.", new NotFoundException("No such account."));
        AssertAnswer(StatusCodes.Status409Conflict, "Username already exists.", new ConflictException("Username already exists."));
        // Not 401: the frontend treats a 401 as an expired session and redirects to the login page
        AssertAnswer(StatusCodes.Status400BadRequest, "Key is incorrect.", new InvalidSecretException("Key is incorrect."));
        AssertAnswer(StatusCodes.Status400BadRequest, "Not your own.", new AdminAccountException("Not your own."));
        AssertAnswer(StatusCodes.Status400BadRequest, "Something to read.", new UnmappedServiceException("Something to read."));
    }

    [Fact]
    public void OnException_AnyOtherException_Returns500WithoutItsMessage()
    {
        AssertAnswer(StatusCodes.Status500InternalServerError, GenericErrorMessage, new InvalidOperationException("Invalid column name 'Password' in SELECT * FROM Account"));
        AssertAnswer(StatusCodes.Status500InternalServerError, GenericErrorMessage, new IOException(@"The process cannot access the file 'D:\Shared\Videos\a.mp4'."));
    }

    // The reason may tell what the message keeps from the client on purpose, so only the log gets it
    [Fact]
    public void OnException_ApiExceptionWithALogReason_ReturnsOnlyItsMessage()
    {
        ApiException exception = new(StatusCodes.Status404NotFound, "Not here.", "the roles of 'Videos/Private' don't let the account in");

        AssertAnswer(StatusCodes.Status404NotFound, "Not here.", exception);
        Assert.DoesNotContain("Videos/Private", JsonSerializer.Serialize(Filter(exception).Value), StringComparison.Ordinal);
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
        AssertAnswer(StatusCodes.Status500InternalServerError, GenericErrorMessage, new TaskCanceledException());
    }

    private static void AssertAnswer(int expectedStatus, string expectedError, Exception exception)
    {
        ObjectResult result = Filter(exception);

        Assert.Equal(expectedStatus, result.StatusCode);
        Assert.Contains("application/json", result.ContentTypes);
        GenericResponse response = Assert.IsType<GenericResponse>(result.Value);
        Assert.Equal(expectedError, response.Error);
        Assert.Null(response.Message);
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

    private sealed class UnmappedServiceException(string message) : ServiceException(message);
}
