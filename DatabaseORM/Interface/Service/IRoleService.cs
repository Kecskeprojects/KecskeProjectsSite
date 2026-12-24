namespace DatabaseORM.Interface.Service;

public interface IRoleService
{
    Task<List<string>> GetRoleNamesAsync();
}
