namespace Backend.Constants;

public static class LoggingConstants
{
    // Without a LogPath in the configuration, inside the app's folder
    public const string DefaultLogPath = "log";

    public const int MaxWriteAttempts = 3;
    public static readonly TimeSpan WriteRetryDelay = TimeSpan.FromMilliseconds(100);
}
