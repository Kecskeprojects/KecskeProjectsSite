namespace DatabaseORM.Communication.Resource;

public class FileDirectoryResource
{
    /// <summary>
    /// Relative to the base file directory, with "/" separators
    /// </summary>
    public string Path { get; set; } = null!;

    public List<string> Roles { get; set; } = [];
}
