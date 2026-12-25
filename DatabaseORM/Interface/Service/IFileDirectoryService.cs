using DatabaseORM.Communication.Resource;

namespace DatabaseORM.Interface.Service;

public interface IFileDirectoryService
{
    Task<List<FileDirectoryResource>> GetFileDirectoryRowsAsync();
    Task SaveFileDirectoryRowAsync(string path, List<string> roleNames);
    Task RemoveFileDirectoryRowAsync(string path);
}
