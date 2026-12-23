using Backend.Communication.Internal;
using Microsoft.AspNetCore.Http;

namespace Tests.Common.Tools;

// Every refusal answers alike, so typed paths map nothing out; only the log reason tells them apart
internal static class NoAccess
{
    public const string Message = "This file or directory does not exist, or you have no access to it.";

    public static void AssertRefusal(ApiException exception, string? expectedLogReason = null)
    {
        Assert.Equal(StatusCodes.Status404NotFound, exception.StatusCode);
        Assert.Equal(Message, exception.Message);
        if (expectedLogReason is not null)
        {
            Assert.Equal(expectedLogReason, exception.LogReason);
        }
    }
}
