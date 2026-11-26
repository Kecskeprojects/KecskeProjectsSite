using Backend;
using DatabaseORM.Constants;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using System.Runtime.Versioning;
using Tests.Common.Tools;

namespace Tests.Integration.Container;

// Building the app checks that every registered service can be created (ValidateOnBuild) and that no singleton holds a
// scoped service (ValidateScopes). Nothing runs: the hosted services, such as the firewall watcher, only start with the
// app, and the database is only reached by a query
[SupportedOSPlatform("windows")]
[Collection(MapsterGlobalSettingsCollection.Name)]
public class ServiceRegistrationTests
{
    [Fact]
    public async Task ConfigureServices_EveryRegistration_CanBeCreated()
    {
        WebApplicationBuilder builder = CreateValidatingBuilder();

        Program.ConfigureServices(builder.Configuration, builder.Services);

        await using WebApplication app = builder.Build();
    }

    // Proves the check above can fail
    [Fact]
    public void Build_ServiceWithAMissingDependency_Throws()
    {
        WebApplicationBuilder builder = CreateValidatingBuilder();
        Program.ConfigureServices(builder.Configuration, builder.Services);
        _ = builder.Services.AddScoped<ServiceWithAMissingDependency>();

        _ = Assert.Throws<AggregateException>(builder.Build);
    }

    private static WebApplicationBuilder CreateValidatingBuilder()
    {
        WebApplicationBuilder builder = WebApplication.CreateBuilder(new WebApplicationOptions { EnvironmentName = Environments.Production });

        // Only these values, not the developer's appsettings.json
        builder.Configuration.Sources.Clear();
        _ = builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            [$"ConnectionStrings:{ConfigurationKeys.DatabaseConnection}"] = "Server=localhost;Database=NotUsed;Integrated Security=true",
            [ConfigurationKeys.Environment] = "Production",
        });
        _ = builder.Host.UseDefaultServiceProvider(options =>
        {
            options.ValidateOnBuild = true;
            options.ValidateScopes = true;
        });

        return builder;
    }

    private interface INotRegistered;

    private sealed class ServiceWithAMissingDependency(INotRegistered dependency)
    {
        public INotRegistered Dependency { get; } = dependency;
    }
}
