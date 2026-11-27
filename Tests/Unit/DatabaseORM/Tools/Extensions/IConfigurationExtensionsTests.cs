using DatabaseORM.Constants;
using DatabaseORM.Tools.Extensions;
using Microsoft.Extensions.Configuration;

namespace Tests.Unit.DatabaseORM.Tools.Extensions;

// The "Environment" value, not ASPNETCORE_ENVIRONMENT, decides. Production means no Swagger, strict cookies and no
// sensitive-data logging, so a missing value must count as Production (fail safe)
public class IConfigurationExtensionsTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void IsProduction_NoEnvironmentValue_CountsAsProduction(string? environment)
    {
        Assert.True(ConfigurationWith(environment).IsProduction());
    }

    [Fact]
    public void IsProduction_EnvironmentKeyMissing_CountsAsProduction()
    {
        Assert.True(new ConfigurationBuilder().Build().IsProduction());
    }

    [Theory]
    [InlineData("Development")]
    [InlineData("development")]
    [InlineData("DEVELOPMENT")]
    [InlineData("Dev")]
    [InlineData("dev")]
    [InlineData("Test")]
    [InlineData("TEST")]
    [InlineData(" Development ")]
    public void IsProduction_DevelopmentDevOrTestInAnyCase_ReturnsFalse(string environment)
    {
        Assert.False(ConfigurationWith(environment).IsProduction());
    }

    // Only the development names turn the production settings off, so a typo fails safe
    [Theory]
    [InlineData("Production")]
    [InlineData("production")]
    [InlineData("Prod")]
    [InlineData("Staging")]
    [InlineData("Developement")]
    [InlineData("Testing")]
    [InlineData("Dev Test")]
    public void IsProduction_AnyOtherValue_ReturnsTrue(string environment)
    {
        Assert.True(ConfigurationWith(environment).IsProduction());
    }

    private static IConfiguration ConfigurationWith(string? environment)
    {
        return new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { [ConfigurationKeys.Environment] = environment })
            .Build();
    }
}
