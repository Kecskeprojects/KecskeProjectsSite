namespace DatabaseORM.Communication.Resource;

public class FileDirectoryResource
{
    // Relative to the base file directory, with "/" separators
    public string Path { get; set; } = null!;

    public List<string> Roles { get; set; } = [];
}
