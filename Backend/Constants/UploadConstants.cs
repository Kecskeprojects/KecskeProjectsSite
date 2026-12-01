namespace Backend.Constants;

public static class UploadConstants
{
    public static readonly TimeSpan AbandonedPartialUploadAge = TimeSpan.FromDays(1);
    public static readonly TimeSpan PartialUploadCleanupInterval = TimeSpan.FromHours(1);
    public static readonly string PartialUploadSuffix = ".partial";
}
