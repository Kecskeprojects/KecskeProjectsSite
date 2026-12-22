namespace Backend.Constants;

public static class UploadConstants
{
    public static readonly TimeSpan AbandonedPartialUploadAge = TimeSpan.FromDays(1);
    public static readonly TimeSpan PartialUploadCleanupInterval = TimeSpan.FromHours(1);

    // Hidden, at the root of the base file directory, where no row makes it accessible
    public const string PartialUploadDirectoryName = ".uploads";
}
