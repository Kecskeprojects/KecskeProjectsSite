using System.Linq.Expressions;

namespace DatabaseORM.Interface.Repository;

/// <summary>
/// What the services query and save through. GenericRepository is the one implementation; the interface lets the tests
/// answer from rows of their own (Tests/Mocks/Database/RepositoryFakes). Public, because the services that take it are.
/// </summary>
public interface IGenericRepository<TEntity> where TEntity : class
{
    ValueTask<TEntity?> FindByIdAsync(int id);

    Task<TEntity?> FirstOrDefaultAsync(
        Expression<Func<TEntity, bool>> predicate,
        params Expression<Func<TEntity, object>>[]? includes);

    Task<List<TEntity>> GetListAsync(
        Expression<Func<TEntity, bool>>? predicate = null,
        Expression<Func<TEntity, object>>? orderBy = null,
        bool ascending = true,
        params Expression<Func<TEntity, object>>[]? includes);

    Task<bool> ExistsAsync(Expression<Func<TEntity, bool>> predicate);

    Task<int> SaveChangesAsync(bool saveChanges = true);

    Task<int> AddAsync(TEntity item, bool saveChanges = true);

    Task<int> AddAsync(ICollection<TEntity> items, bool saveChanges = true);

    Task<int> RemoveAsync(TEntity item, bool saveChanges = true);

    Task<int> RemoveAsync(ICollection<TEntity> items, bool saveChanges = true);

    Task<int> RemoveAsync(Expression<Func<TEntity, bool>> predicate, bool saveChanges = true);

    Task<int> UpdateAsync(TEntity item, bool saveChanges = true);

    Task<int> UpdateAsync(ICollection<TEntity> items, bool saveChanges = true);
}
