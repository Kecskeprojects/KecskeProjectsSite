using DatabaseORM.Interface.Repository;
using DatabaseORM.Interface.Service;
using DatabaseORM.Model;

namespace DatabaseORM.Service;

internal sealed class RoleService(IGenericRepository<Role> repository) : GenericService<Role>(repository), IRoleService
{
    public async Task<List<string>> GetRoleNamesAsync()
    {
        List<Role> roles = await repository.GetListAsync(orderBy: role => role.Name);
        return roles.Select(role => role.Name).ToList();
    }
}
