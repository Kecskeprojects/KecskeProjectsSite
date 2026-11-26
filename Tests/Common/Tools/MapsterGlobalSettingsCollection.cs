namespace Tests.Common.Tools;

// The services map through Mapster's global settings (Adapt without a config), and building the app registers into them
// too. The test classes that use them share this collection, so they never run at the same time.
[CollectionDefinition(Name)]
public sealed class MapsterGlobalSettingsCollection
{
    public const string Name = "Mapster global settings";
}
