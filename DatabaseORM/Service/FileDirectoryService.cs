using DatabaseORM.Communication.Exceptions;
using DatabaseORM.Communication.Resource;
using DatabaseORM.Interface.Repository;
using DatabaseORM.Interface.Service;
using DatabaseORM.Model;

namespace DatabaseORM.Service;

internal sealed class FileDirectoryService(
    IGenericRepository<FileDirectory> repository,
    IGenericRepository<Role> roleRepository
    ) : GenericService<FileDirectory>(repository), IFileDirectoryService
{
    // Every row, as there are only a few, and each one on a path counts
    public async Task<List<FileDirectoryResource>> GetFileDirectoryRowsAsync()
    {
        List<FileDirectory> fileDirectories = await repository.GetListAsync(includes: fileDirectory => fileDirectory.Roles);

        return MapList<FileDirectory, FileDirectoryResource>(fileDirectories);
    }

    public async Task SaveFileDirectoryRowAsync(string path, List<string> roleNames)
    {
        List<Role> roles = await roleRepository.GetListAsync(role => roleNames.Contains(role.Name));

        // A row without roles lets every account in, so none may get lost
        if (roles.Count < roleNames.Count)
        {
            throw new NotFoundException("One of the roles doesn't exist.");
        }

        FileDirectory fileDirectory = await GetByPathAsync(path) ?? new() { Path = path };
        fileDirectory.Roles = roles;

        _ = fileDirectory.FileDirectoryId > 0
            ? await repository.UpdateAsync(fileDirectory)
            : await repository.AddAsync(fileDirectory);
    }

    public async Task RemoveFileDirectoryRowAsync(string path)
    {
        FileDirectory fileDirectory = await GetByPathAsync(path)
            ?? throw new NotFoundException("This folder isn't in the list.");

        // The database doesn't remove them with the row
        fileDirectory.Roles.Clear();
        _ = await repository.RemoveAsync(fileDirectory);
    }

    // Not compared by SQL Server, which takes some names Windows tells apart for the same, such as "Strasse" and "Straße"
    private async Task<FileDirectory?> GetByPathAsync(string path)
    {
        List<FileDirectory> fileDirectories = await repository.GetListAsync(includes: fileDirectory => fileDirectory.Roles);
        return fileDirectories.Find(fileDirectory => fileDirectory.Path.Equals(path, StringComparison.OrdinalIgnoreCase));
    }
}
