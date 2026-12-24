using DatabaseORM.Communication.Resource;
using DatabaseORM.Model;
using Mapster;

namespace DatabaseORM.Mapping.MappingProfiles;

public static class MappingConfiguration
{
    public static void RegisterMappings(TypeAdapterConfig config)
    {
        // The rows are typed by hand, and a path with other separators would restrict nothing
        config.NewConfig<FileDirectory, FileDirectoryResource>()
            .Map(dest => dest.Path, src => src.Path.Replace('\\', '/').Trim('/'))
            .Map(dest => dest.Roles, src => src.Roles.Select(role => role.Name).ToList())
            .Compile();
        config.NewConfig<Account, AccountResource>()
            .Map(dest => dest.Roles, src => src.Roles.Select(role => role.Name).ToList())
            .Compile();
        config.NewConfig<Account, LoggedInAccount>()
            .Map(dest => dest.Roles, src => src.Roles.Select(role => role.Name).ToList())
            .Compile();
        config.NewConfig<PermittedIpAddress, PermittedIpAddressResource>()
            .Map(dest => dest.UserName, src => src.Account.UserName)
            .Compile();
        config.NewConfig<BlockedIpAddress, BlockedIpAddressResource>()
            .Map(dest => dest.UserName, src => src.BlockedByAccount.UserName)
            .Map(dest => dest.RejectedUserName, src => src.RejectedAccount == null ? null : src.RejectedAccount.UserName)
            .Compile();
    }
}
