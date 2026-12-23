using DatabaseORM.Constants;
using Microsoft.Extensions.Configuration;

namespace DatabaseORM.Tools.Extensions;

public static class IConfigurationExtensions
{
    private static readonly string[] nonProductionEnvironments =
    [
        EnvironmentConstants.Development,
        EnvironmentConstants.Dev,
        EnvironmentConstants.Test,
    ];

    // Any other value, a typo or none counts as Production, so a misconfigured deployment fails safe
    public static bool IsProduction(this IConfiguration configuration)
    {
        string? environment = configuration[ConfigurationKeys.Environment]?.Trim();

        return !nonProductionEnvironments.Contains(environment, StringComparer.OrdinalIgnoreCase);
    }
}
