namespace Tests.Common.Tools;

// The services map through Mapster's global settings (Adapt without a config), and building the app registers into them
// too. The test classes that use them share this collection, so they never run at the same time.
[CollectionDefinition(Name)]
[System.Diagnostics.CodeAnalysis.SuppressMessage("Naming", "CA1711:Identifiers should not have incorrect suffix", Justification = "An xUnit collection definition; the suffix says what it is")]
public sealed class MapsterGlobalSettingsCollection
{
    public const string Name = "Mapster global settings";
}
