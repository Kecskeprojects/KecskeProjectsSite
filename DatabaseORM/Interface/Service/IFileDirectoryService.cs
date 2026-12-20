using DatabaseORM.Communication.Internal;
using DatabaseORM.Communication.Resource;

namespace DatabaseORM.Interface.Service;

public interface IFileDirectoryService
{
    Task<FileDirectoryAccess> GetAccessAsync(LoggedInAccount loggedInAccount);
    Task<List<string>> GetCategoryPathsAsync();
}
