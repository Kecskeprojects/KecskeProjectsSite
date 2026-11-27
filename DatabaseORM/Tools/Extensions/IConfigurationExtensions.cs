using DatabaseORM.Constants;
using Microsoft.Extensions.Configuration;

namespace DatabaseORM.Tools.Extensions;

public static class IConfigurationExtensions
{
    private static readonly string[] NonProductionEnvironments =
    [
        EnvironmentConstants.Development,
        EnvironmentConstants.Dev,
        EnvironmentConstants.Test,
    ];

    /// <summary>
    /// Checks the "Environment" value of the appsettings file. Only Development, Dev or Test, in any case, turn the
    /// production settings off. Any other value, a typo or no value counts as Production, so a misconfigured deployment
    /// fails safe (no Swagger, strict cookies, no sensitive data logging) instead of open.
    /// </summary>
    public static bool IsProduction(this IConfiguration configuration)
    {
        string? environment = configuration[ConfigurationKeys.Environment]?.Trim();

        return !NonProductionEnvironments.Contains(environment, StringComparer.OrdinalIgnoreCase);
    }
}
