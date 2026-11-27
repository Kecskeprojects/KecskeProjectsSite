namespace Tests.Common.Tools;

// The SSDT scripts of the Database project, which Tests.csproj copies next to the test assembly. Each holds one object,
// with no GO separators, so a trigger script runs as one batch
public static class DatabaseProjectScripts
{
    public static List<string> TableScripts()
    {
        return Read("Tables");
    }

    public static List<string> TriggerScripts()
    {
        return Read("Triggers");
    }

    // Throws when the folder is missing or empty, so a broken copy can't make a test pass on no scripts at all
    private static List<string> Read(string folder)
    {
        List<string> scripts = Directory.GetFiles(Path.Combine(AppContext.BaseDirectory, "Database", folder), "*.sql")
            .Order(StringComparer.Ordinal)
            .Select(File.ReadAllText)
            .ToList();

        return scripts.Count > 0
            ? scripts
            : throw new InvalidOperationException($"No SSDT scripts were copied to the test output's Database/{folder} folder.");
    }
}
