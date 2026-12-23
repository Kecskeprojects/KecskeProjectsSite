using DatabaseORM.Communication.Resource;
using DatabaseORM.Interface.Repository;
using DatabaseORM.Interface.Service;
using DatabaseORM.Model;

namespace DatabaseORM.Service;

internal sealed class FileDirectoryService(IGenericRepository<FileDirectory> repository) : GenericService<FileDirectory>(repository), IFileDirectoryService
{
    // Every row, as there are only a few, and each one on a path counts
    public async Task<List<FileDirectoryResource>> GetFileDirectoryRowsAsync()
    {
        List<FileDirectory> fileDirectories = await repository.GetListAsync(includes: fileDirectory => fileDirectory.Roles);

        return MapList<FileDirectory, FileDirectoryResource>(fileDirectories);
    }
}
