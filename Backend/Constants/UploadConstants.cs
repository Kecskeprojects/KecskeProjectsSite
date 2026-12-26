namespace Backend.Constants;

public static class UploadConstants
{
    public static readonly TimeSpan AbandonedPartialUploadAge = TimeSpan.FromDays(1);

    public const string PartialUploadDirectoryName = ".uploads";

    public const int WriteBufferSize = 16 * 1024 * 1024;

    // Windows' mark for a file from the internet, a second stream of the file
    public const string InternetMarkStream = ":Zone.Identifier";
    public const string InternetMark = "[ZoneTransfer]\r\nZoneId=3\r\n";
}
