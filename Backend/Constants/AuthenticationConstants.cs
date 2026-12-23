namespace Backend.Constants;

public static class AuthenticationConstants
{
    public const string CookieName = "KecskeProjects.Login";
    public static readonly TimeSpan LoginLifetime = TimeSpan.FromDays(5);
}
