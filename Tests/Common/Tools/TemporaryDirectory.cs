namespace Tests.Common.Tools;

/// <summary>
/// An empty folder under the temp path for one test, deleted with everything in it on Dispose. Its files are made normal
/// first, because Directory.Delete can't remove a read-only file.
/// </summary>
public sealed class TemporaryDirectory : IDisposable
{
    public TemporaryDirectory()
    {
        FullPath = Path.Combine(Path.GetTempPath(), $"KecskeTests_{Guid.NewGuid():N}");
        _ = Directory.CreateDirectory(FullPath);
    }

    public string FullPath { get; }

    public string PathOf(params string[] parts)
    {
        return Path.Combine([FullPath, .. parts]);
    }

    public string CreateFileDirectory(params string[] parts)
    {
        return Directory.CreateDirectory(PathOf(parts)).FullName;
    }

    // A small file with the given attributes (FileAttributes.Hidden for an upload's partial file), last written at the
    // given time, in folders created as needed
    public string CreateFile(FileAttributes attributes, DateTime lastWriteUtc, params string[] parts)
    {
        string path = PathOf(parts);
        _ = Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        File.WriteAllBytes(path, [1, 2, 3]);
        File.SetAttributes(path, attributes);
        File.SetLastWriteTimeUtc(path, lastWriteUtc);
        return path;
    }

    public void Dispose()
    {
        foreach (string file in Directory.EnumerateFiles(FullPath, "*", SearchOption.AllDirectories))
        {
            File.SetAttributes(file, FileAttributes.Normal);
        }

        Directory.Delete(FullPath, recursive: true);
    }
}
