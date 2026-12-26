using DatabaseORM.Communication.Resource;
using DatabaseORM.Mapping.MappingProfiles;
using DatabaseORM.Model;
using Mapster;

namespace Tests.Unit.DatabaseORM.Mapping.MappingProfiles;

// A config of their own, so the tests don't share Mapster's global settings with the app's registration
public class MappingConfigurationTests
{
    // Mapster leaves a resource member without a source empty, without an error. With RequireDestinationMemberSource,
    // compiling such a mapping throws, and RegisterMappings compiles every mapping it registers
    [Fact]
    public void RegisterMappings_StrictConfig_GivesEveryResourceMemberASource()
    {
        MappingConfiguration.RegisterMappings(new TypeAdapterConfig { RequireDestinationMemberSource = true });
    }

    [Theory]
    [InlineData(@"Videos\Private")]
    [InlineData("Videos/Private/")]
    [InlineData(@"\Videos\Private\")]
    public void Map_FileDirectoryWithOtherSeparators_GivesThePathAsItIsCompared(string path)
    {
        TypeAdapterConfig config = new();
        MappingConfiguration.RegisterMappings(config);

        FileDirectoryResource resource = new FileDirectory { Path = path }.Adapt<FileDirectoryResource>(config);

        Assert.Equal("Videos/Private", resource.Path);
    }
}
