namespace DatabaseORM.Constants;

public static class EnvironmentConstants
{
    // The "Environment" values (any case) that turn production settings off; anything else counts as Production
    public const string Development = "Development";
    public const string Dev = "Dev";
    public const string Test = "Test";
    public static readonly string[] NonProduction = [Development, Dev, Test];

    public const string Production = "Production";
}
