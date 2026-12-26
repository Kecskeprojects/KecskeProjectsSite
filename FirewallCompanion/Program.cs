using DatabaseORM;
using FirewallCompanion.BackgroundServices;
using FirewallCompanion.Constants;
using FirewallCompanion.Interface.SystemServices;
using FirewallCompanion.Logging;
using FirewallCompanion.SystemServices;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace FirewallCompanion;

public static class Program
{
    public static void Main()
    {
        // A scheduled task starts a program in Windows' folder, not in the program's own
        HostApplicationBuilder builder = Host.CreateApplicationBuilder(new HostApplicationBuilderSettings { ContentRootPath = AppContext.BaseDirectory });

        ConfigureServices(builder);

        using IHost host = builder.Build();
        host.Run();
    }

    // Internal for the container test
    internal static void ConfigureServices(HostApplicationBuilder builder)
    {
        DatabaseStartup.ConfigureDatabaseServices(builder.Configuration, builder.Services);

        // Not EF's own entries: it writes one for each query, and the updater logs a failure once
        _ = builder.Logging
            .ClearProviders()
            .AddSimpleConsole(options =>
            {
                options.SingleLine = true;
                options.UseUtcTimestamp = true;
                options.TimestampFormat = LoggingConstants.TimestampFormat;
            })
            .AddFilter("Microsoft.EntityFrameworkCore", LogLevel.None);
        _ = builder.Services.AddSingleton<ILoggerProvider>(services =>
            new FileLogger(Path.Combine(AppContext.BaseDirectory, LoggingConstants.LogDirectory), services.GetRequiredService<TimeProvider>()));

        _ = builder.Services.AddSingleton(TimeProvider.System);
        _ = builder.Services.AddSingleton<IFirewallRuleService, FirewallRuleService>();
        _ = builder.Services.AddHostedService<FirewallRuleUpdater>();
    }
}
