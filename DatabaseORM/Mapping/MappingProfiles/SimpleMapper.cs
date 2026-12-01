using DatabaseORM.Communication.Resource;
using DatabaseORM.Model;
using Mapster;

namespace DatabaseORM.Mapping.MappingProfiles;

public static class MappingConfiguration
{
    /// <summary>
    /// Registers and compiles every mapping on the given config (GlobalSettings in the app, which Adapt uses)
    /// </summary>
    public static void RegisterMappings(TypeAdapterConfig config)
    {
        config.NewConfig<FileDirectory, FileDirectoryResource>().Compile();
        config.NewConfig<Account, AccountResource>()
            .Map(dest => dest.Roles, src => src.Roles.Select(role => role.Name).ToList())
            .Compile();
        config.NewConfig<Account, LoggedInAccount>()
            .Map(dest => dest.Roles, src => src.Roles.Select(role => role.Name).ToList())
            .Compile();
    }
}
