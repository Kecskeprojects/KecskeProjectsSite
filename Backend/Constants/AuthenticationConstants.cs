namespace Backend.Constants;

public static class AuthenticationConstants
{
    public const string CookieName = "KecskeProjects.Login";
    public const string PasswordMarkClaim = "PasswordMark";
    // In bytes. The largest form, a name and a password of the longest allowed, stays well below it
    public const int MaxRequestSize = 16 * 1024;
    public static readonly TimeSpan LoginLifetime = TimeSpan.FromDays(14);
}
