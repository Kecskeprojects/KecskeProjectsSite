namespace Backend.Constants;

public static class RateLimitPolicies
{
    // For the endpoints that check credentials (login, register, password reset)
    public const string Authentication = "Authentication";

    public const int AuthenticationPermitLimit = 5;
    public static readonly TimeSpan AuthenticationWindow = TimeSpan.FromMinutes(1);

    public const string LogCategory = "Backend.RateLimiting";
}
