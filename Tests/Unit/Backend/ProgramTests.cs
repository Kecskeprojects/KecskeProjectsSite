using Backend;
using Backend.Communication.Outgoing;
using DatabaseORM.Constants;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using System.Runtime.Versioning;

namespace Tests.Unit.Backend;

// The parts of Program that the pipeline tests can't reach: a missing setting at startup, and a validation error
// without a message
[SupportedOSPlatform("windows")]
public class ProgramTests
{
    // Without the frontend's origins CORS would let no frontend in, so the app stops at startup instead
    [Fact]
    public async Task ConfigurePipeline_NoFrontendDomains_Throws()
    {
        WebApplicationBuilder builder = WebApplication.CreateBuilder();
        builder.Configuration.Sources.Clear();
        _ = builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            [ConfigurationKeys.Environment] = EnvironmentConstants.Production,
        });
        await using WebApplication app = builder.Build();

        InvalidOperationException exception = Assert.Throws<InvalidOperationException>(() => Program.ConfigurePipeline(app));
        Assert.Equal("FrontendDomain configuration value is missing", exception.Message);
    }

    // An error can come with only an exception and no message (a model binder that throws); the user still gets a reason
    [Fact]
    public void InvalidModelStateResponse_ErrorsWithoutMessages_SaysTheRequestIsNotValid()
    {
        ModelStateDictionary modelState = new();
        modelState.AddModelError("UserName", "");
        ActionContext context = new(new DefaultHttpContext(), new RouteData(), new ActionDescriptor(), modelState);

        BadRequestObjectResult result = Program.InvalidModelStateResponse(context);

        GenericResponse response = Assert.IsType<GenericResponse>(result.Value);
        Assert.Equal("The request is not valid.", response.Error);
        Assert.Null(response.Message);
    }
}
