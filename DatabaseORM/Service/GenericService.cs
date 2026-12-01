using DatabaseORM.Mapping;
using DatabaseORM.Interface.Repository;

namespace DatabaseORM.Service;

/// <summary>
/// Base class of the services. Services return plain values (null or an empty list when nothing matches)
/// and throw a <see cref="Communication.Exceptions.ServiceException"/> subclass for outcomes the user should read.
/// </summary>
internal abstract class GenericService<TEntity>(IGenericRepository<TEntity> repository) where TEntity : class
{
    protected readonly IGenericRepository<TEntity> repository = repository;

    protected static List<TResource> MapList<TData, TResource>(List<TData> data)
    {
        return new MapperUtilities().Map<TData, TResource>(data);
    }

    protected static TResource Map<TData, TResource>(TData data) where TData : notnull
    {
        return new MapperUtilities().Map<TData, TResource>(data)!;
    }
}
