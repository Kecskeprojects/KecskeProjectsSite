using DatabaseORM.Communication.Resource;

namespace DatabaseORM.Interface.Service;

public interface IFileDirectoryService
{
    Task<bool> AccountHasAccessToDirectoryAsync(LoggedInAccount loggedInAccount, string categoryDirectory);
    Task<List<FileDirectoryResource>> GetAccountAccessibleDirectoriesAsync(LoggedInAccount loggedInAccount);
}
