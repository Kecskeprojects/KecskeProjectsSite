namespace Backend.Communication.Internal;

public class FileStorageTargetPathDetails
{
    public FileStorageTargetPathDetails(string? targetPath, bool isFile = false)
    {
        targetPath ??= string.Empty;
        string normalizedTargetPath = targetPath
            .Replace("/", Path.DirectorySeparatorChar.ToString()).Replace(Path.DirectorySeparatorChar.ToString() + Path.DirectorySeparatorChar.ToString(), Path.DirectorySeparatorChar.ToString())
            .Trim(Path.DirectorySeparatorChar)
            .Split("?")[0];

        IEnumerable<string> parts = normalizedTargetPath.Split(Path.DirectorySeparatorChar, StringSplitOptions.RemoveEmptyEntries);

        if (!parts.Any())
        {
            throw new ApiException(StatusCodes.Status400BadRequest, "The target path must contain at least the folder.");
        }

        TargetPath = normalizedTargetPath;
        RootDirectory = parts.First();

        if (!isFile)
        {
            RelativeFileDirectory = string.Join(Path.DirectorySeparatorChar.ToString(), parts);
            return;
        }

        if (parts.Count() < 2)
        {
            throw new ApiException(StatusCodes.Status400BadRequest, "The target path must contain at least two parts: the folder and the client file hash.");
        }

        RelativeFileDirectory = string.Join(Path.DirectorySeparatorChar.ToString(), parts.Take(parts.Count() - 1));
        FileClientHash = parts.Last();
    }

    public string TargetPath { get; private set; }
    public string RootDirectory { get; private set; }
    public string RelativeFileDirectory { get; private set; }
    public string? FileClientHash { get; private set; }
}
