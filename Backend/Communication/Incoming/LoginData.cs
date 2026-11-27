namespace Backend.Communication.Incoming;

public class LoginData : CredentialsData
{
    // Checked: the login cookie gets an expiry date, so it survives closing the browser. Unchecked (or missing from the
    // form): a browser-session cookie, gone when the browser closes. Either way the login slides and ends after
    // AuthenticationConstants.LoginLifetime without use
    public bool RememberMe { get; set; }
}
