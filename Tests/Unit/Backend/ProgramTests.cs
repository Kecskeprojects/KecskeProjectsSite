using Backend;
using DatabaseORM.Constants;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.Configuration;

namespace Tests.Unit.Backend;

// The part of Program that the pipeline tests can't reach: a missing setting at startup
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
}
