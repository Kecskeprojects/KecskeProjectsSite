using DatabaseORM.Constants;
using DatabaseORM.Context;
using DatabaseORM.Interface.Repository;
using DatabaseORM.Mapping.MappingProfiles;
using DatabaseORM.Repository;
using DatabaseORM.Service;
using DatabaseORM.Tools.Extensions;
using Mapster;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace DatabaseORM;

public static class DatabaseStartup
{
    public static void ConfigureDatabaseServices(ConfigurationManager configuration, IServiceCollection services)
    {
        string? databaseConnectionString = configuration.GetConnectionString(ConfigurationKeys.DatabaseConnection);
        bool isProduction = configuration.IsProduction();

        if (string.IsNullOrWhiteSpace(databaseConnectionString))
        {
            throw new InvalidOperationException("Database connection string is not configured.");
        }

        // Register Mapster mappings
        MappingConfiguration.RegisterMappings(TypeAdapterConfig.GlobalSettings);

        _ = services.AddDbContext<KecskeDatabaseContext>(options => ConfigureDbContext(options, databaseConnectionString, isProduction));

        _ = services.AddScoped(typeof(IGenericRepository<>), typeof(GenericRepository<>));

        _ = services.AddScoped<AccountService>();
        _ = services.AddScoped<FileDirectoryService>();
        _ = services.AddScoped<PermittedIpAddressService>();
    }

    #region Configuration Methods
    private static void ConfigureDbContext(DbContextOptionsBuilder options, string connectionString, bool isProduction)
    {
        // Retries the errors the SQL Server provider counts as transient, such as a dropped connection or a timeout. Three
        // retries wait about 4 seconds in all; the default 6, with up to 30 seconds each, would keep a request waiting a minute
        _ = options.UseSqlServer(connectionString, sqlServerOptions => sqlServerOptions.EnableRetryOnFailure(maxRetryCount: 3))
            .EnableSensitiveDataLogging(!isProduction)
            .EnableDetailedErrors(!isProduction);
    }
    #endregion
}
