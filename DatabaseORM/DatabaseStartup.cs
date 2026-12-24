using DatabaseORM.Constants;
using DatabaseORM.Context;
using DatabaseORM.Interface.Repository;
using DatabaseORM.Interface.Service;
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

        _ = services.AddScoped<IAccountService, AccountService>();
        _ = services.AddScoped<IBlockedIpAddressService, BlockedIpAddressService>();
        _ = services.AddScoped<IFileDirectoryService, FileDirectoryService>();
        _ = services.AddScoped<IPermittedIpAddressService, PermittedIpAddressService>();
        _ = services.AddScoped<IRoleService, RoleService>();
    }

    #region Configuration Methods
    private static void ConfigureDbContext(DbContextOptionsBuilder options, string connectionString, bool isProduction)
    {
        // Retries transient SQL errors 3 times (about 4 seconds), not the default 6 of up to 30 seconds each
        _ = options.UseSqlServer(connectionString, sqlServerOptions => sqlServerOptions.EnableRetryOnFailure(maxRetryCount: 3))
            .EnableSensitiveDataLogging(!isProduction)
            .EnableDetailedErrors(!isProduction);
    }
    #endregion
}
