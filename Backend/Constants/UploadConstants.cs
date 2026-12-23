namespace Backend.Constants;

public static class UploadConstants
{
    public static readonly TimeSpan AbandonedPartialUploadAge = TimeSpan.FromDays(1);

    public const string PartialUploadDirectoryName = ".uploads";

    public const int WriteBufferSize = 16 * 1024 * 1024;
}
