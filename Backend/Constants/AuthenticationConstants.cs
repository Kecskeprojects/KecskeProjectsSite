namespace Backend.Constants;

public static class AuthenticationConstants
{
    /// <summary>
    /// How long a login lasts without use. It slides: a request in the second half of it reissues the cookie for the
    /// whole time again, so an idle login ends between half of this and all of it after the last request
    /// </summary>
    public static readonly TimeSpan LoginLifetime = TimeSpan.FromDays(5);
}
