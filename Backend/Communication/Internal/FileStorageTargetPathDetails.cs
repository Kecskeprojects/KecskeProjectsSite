namespace Backend.Communication.Internal;

public class FileStorageTargetPathDetails
{
    private static readonly string separator = Path.DirectorySeparatorChar.ToString();

    public FileStorageTargetPathDetails(string? targetPath)
    {
        string pathWithoutQuery = (targetPath ?? string.Empty).Split("?")[0];
        List<string> parts = pathWithoutQuery.Split(["/", separator], StringSplitOptions.RemoveEmptyEntries).ToList();

        if (parts.Count == 0)
        {
            throw new ApiException(StatusCodes.Status400BadRequest, "The target path must contain at least the folder.");
        }

        FileDirectoryPath = string.Join("/", parts);
        RelativeFileDirectory = string.Join(separator, parts);
    }

    /// <summary>
    /// The file directory's path as Windows writes it
    /// </summary>
    public string RelativeFileDirectory { get; private set; }

    /// <summary>
    /// The same as the frontend and the database write it, with "/" separators
    /// </summary>
    public string FileDirectoryPath { get; private set; }
}
