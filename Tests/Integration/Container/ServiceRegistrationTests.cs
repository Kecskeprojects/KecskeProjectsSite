using Backend;
using DatabaseORM.Constants;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Tests.Common.Tools;

namespace Tests.Integration.Container;

// Building the app checks that every registered service can be created (ValidateOnBuild) and that no singleton holds a
// scoped service (ValidateScopes). Nothing runs: the hosted services, such as the firewall watcher, only start with the
// app, and the database is only reached by a query
[Collection(MapsterGlobalSettingsCollection.Name)]
public class ServiceRegistrationTests
{
    [Fact]
    public async Task ConfigureServices_EveryRegistration_CanBeCreated()
    {
        WebApplicationBuilder builder = WebApplication.CreateBuilder(new WebApplicationOptions { EnvironmentName = Environments.Production });

        UseOnlyTestSettings(builder.Configuration);
        _ = builder.Host.UseDefaultServiceProvider(options =>
        {
            options.ValidateOnBuild = true;
            options.ValidateScopes = true;
        });

        Program.ConfigureServices(builder.Configuration, builder.Services);

        await using WebApplication app = builder.Build();
    }

    [Fact]
    public void ConfigureServices_EveryRegistrationOfTheFirewallCompanion_CanBeCreated()
    {
        HostApplicationBuilder builder = Host.CreateApplicationBuilder(new HostApplicationBuilderSettings { EnvironmentName = Environments.Production });
        UseOnlyTestSettings(builder.Configuration);
        builder.ConfigureContainer(new DefaultServiceProviderFactory(new ServiceProviderOptions { ValidateOnBuild = true, ValidateScopes = true }));

        FirewallCompanion.Program.ConfigureServices(builder);

        using IHost host = builder.Build();
    }

    // Not the developer's appsettings.json
    private static void UseOnlyTestSettings(ConfigurationManager configuration)
    {
        configuration.Sources.Clear();
        _ = configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            [$"ConnectionStrings:{ConfigurationKeys.DatabaseConnection}"] = "Server=localhost;Database=NotUsed;Integrated Security=true",
            [ConfigurationKeys.Environment] = "Production",
        });
    }
}
