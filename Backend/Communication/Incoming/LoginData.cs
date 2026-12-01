namespace Backend.Communication.Incoming;

public class LoginData : CredentialsData
{
    // Checked, the cookie survives closing the browser; unchecked, it's a session cookie
    public bool RememberMe { get; set; }
}
