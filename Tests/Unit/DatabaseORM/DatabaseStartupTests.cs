using DatabaseORM;
using DatabaseORM.Constants;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Tests.Unit.DatabaseORM;

public class DatabaseStartupTests
{
    // The app stops at startup, instead of starting and failing at its first query. The check comes before the Mapster
    // registration, so this changes no global settings
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void ConfigureDatabaseServices_NoConnectionString_Throws(string? connectionString)
    {
        using ConfigurationManager configuration = new();
        _ = configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            [$"ConnectionStrings:{ConfigurationKeys.DatabaseConnection}"] = connectionString,
        });

        InvalidOperationException exception = Assert.Throws<InvalidOperationException>(
            () => DatabaseStartup.ConfigureDatabaseServices(configuration, new ServiceCollection()));
        Assert.Equal("Database connection string is not configured.", exception.Message);
    }
}
