using DatabaseORM.Communication.Internal;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Interface.Repository;
using DatabaseORM.Interface.Service;
using DatabaseORM.Model;

namespace DatabaseORM.Service;

internal sealed class FileDirectoryService(IGenericRepository<FileDirectory> repository) : GenericService<FileDirectory>(repository), IFileDirectoryService
{
    /// <summary>
    /// What the account can open. It takes every row: there are only a few, and each one on a path counts.
    /// </summary>
    public async Task<FileDirectoryAccess> GetAccessAsync(LoggedInAccount loggedInAccount)
    {
        List<FileDirectory> fileDirectories = await repository.GetListAsync(includes: fileDirectory => fileDirectory.Roles);

        return new FileDirectoryAccess(loggedInAccount, MapList<FileDirectory, FileDirectoryResource>(fileDirectories));
    }

    /// <summary>
    /// The rows of the first level, whoever they are open to
    /// </summary>
    public async Task<List<string>> GetCategoryPathsAsync()
    {
        List<FileDirectory> fileDirectories = await repository.GetListAsync();

        return MapList<FileDirectory, FileDirectoryResource>(fileDirectories).Select(fileDirectory => fileDirectory.Path).Where(FileDirectoryAccess.IsCategory).ToList();
    }
}
