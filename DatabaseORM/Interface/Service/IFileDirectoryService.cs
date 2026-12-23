using DatabaseORM.Communication.Resource;

namespace DatabaseORM.Interface.Service;

public interface IFileDirectoryService
{
    Task<List<FileDirectoryResource>> GetFileDirectoryRowsAsync();
}
