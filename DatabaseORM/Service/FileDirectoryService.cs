using DatabaseORM.Communication.Resource;
using DatabaseORM.Interface.Repository;
using DatabaseORM.Interface.Service;
using DatabaseORM.Model;

namespace DatabaseORM.Service;

internal sealed class FileDirectoryService(IGenericRepository<FileDirectory> repository) : GenericService<FileDirectory>(repository), IFileDirectoryService
{
    public Task<bool> AccountHasAccessToDirectoryAsync(LoggedInAccount loggedInAccount, string categoryDirectory)
    {
        return repository.ExistsAsync(ff => ff.RelativePath == categoryDirectory
                                            && (ff.Roles.Any(x => loggedInAccount.Roles.Contains(x.Name))
                                                || ff.Roles.Count == 0));
    }

    public async Task<List<FileDirectoryResource>> GetAccountAccessibleDirectoriesAsync(LoggedInAccount loggedInAccount)
    {
        List<FileDirectory> directories = await repository.GetListAsync(ff => ff.Roles.Any(x => loggedInAccount.Roles.Contains(x.Name))
                                                                            || ff.Roles.Count == 0);

        return MapList<FileDirectory, FileDirectoryResource>(directories);
    }
}
