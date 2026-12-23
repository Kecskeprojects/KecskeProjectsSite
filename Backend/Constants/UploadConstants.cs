namespace Backend.Constants;

public static class UploadConstants
{
    public static readonly TimeSpan AbandonedPartialUploadAge = TimeSpan.FromDays(1);

    public const string PartialUploadDirectoryName = ".uploads";
}
