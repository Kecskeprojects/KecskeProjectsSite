using DatabaseORM.Interface.Repository;
using NSubstitute;
using NSubstitute.Core;
using System.Linq.Expressions;

namespace Tests.Mocks.Database;

// Makes a substitute repository work like a table of the given rows: its queries run the service's own predicate on the
// rows, and adds and removes change the list that HasRows returns. It differs from SQL Server in two ways: string
// comparisons are case-sensitive here (the database's collation isn't), and every navigation a row has set counts as
// loaded, so a missing include goes unnoticed.
internal static class RepositoryFakes
{
    public static List<TEntity> HasRows<TEntity>(this IGenericRepository<TEntity> repository, params IEnumerable<TEntity> rows)
        where TEntity : class
    {
        List<TEntity> table = rows.ToList();

        _ = repository.FirstOrDefaultAsync(AnyPredicate<TEntity>(), AnyIncludes<TEntity>())
            .Returns(call => table.FirstOrDefault(Predicate<TEntity>(call)));
        _ = repository.ExistsAsync(AnyPredicate<TEntity>()).Returns(call => table.Any(Predicate<TEntity>(call)));
        _ = repository.GetListAsync(AnyOptionalPredicate<TEntity>(), AnyOrder<TEntity>(), Arg.Any<bool>(), AnyIncludes<TEntity>())
            .Returns(call => Query(table, call));

        _ = repository.AddAsync(Arg.Any<TEntity>(), Arg.Any<bool>()).Returns(call =>
        {
            table.Add(call.ArgAt<TEntity>(0));
            return 1;
        });
        _ = repository.AddAsync(Arg.Any<ICollection<TEntity>>(), Arg.Any<bool>()).Returns(call =>
        {
            ICollection<TEntity> items = call.ArgAt<ICollection<TEntity>>(0);
            table.AddRange(items);
            return items.Count;
        });
        _ = repository.RemoveAsync(Arg.Any<TEntity>(), Arg.Any<bool>()).Returns(call => table.Remove(call.ArgAt<TEntity>(0)) ? 1 : 0);
        _ = repository.RemoveAsync(Arg.Any<ICollection<TEntity>>(), Arg.Any<bool>())
            .Returns(call => call.ArgAt<ICollection<TEntity>>(0).ToList().Count(table.Remove));
        _ = repository.RemoveAsync(AnyPredicate<TEntity>(), Arg.Any<bool>())
            .Returns(call => table.RemoveAll(new Predicate<TEntity>(Predicate<TEntity>(call))));
        _ = repository.UpdateAsync(Arg.Any<TEntity>(), Arg.Any<bool>()).Returns(1);
        _ = repository.UpdateAsync(Arg.Any<ICollection<TEntity>>(), Arg.Any<bool>()).Returns(call => call.ArgAt<ICollection<TEntity>>(0).Count);
        _ = repository.SaveChangesAsync(Arg.Any<bool>()).Returns(1);

        return table;
    }

    // FindByIdAsync finds the row whose key, read by keyOf, is the given ID, as the primary key would
    [System.Diagnostics.CodeAnalysis.SuppressMessage("Reliability", "CA2012:Use ValueTasks correctly", Justification = "NSubstitute's setup calls FindByIdAsync only to name the call it configures; the ValueTask is never awaited")]
    public static void FindsRowsBy<TEntity>(this IGenericRepository<TEntity> repository, List<TEntity> table, Func<TEntity, int> keyOf)
        where TEntity : class
    {
        _ = repository.FindByIdAsync(Arg.Any<int>())
            .Returns(call => new ValueTask<TEntity?>(table.FirstOrDefault(row => keyOf(row) == call.ArgAt<int>(0))));
    }

    private static Expression<Func<TEntity, bool>> AnyPredicate<TEntity>()
    {
        return Arg.Any<Expression<Func<TEntity, bool>>>();
    }

    private static Expression<Func<TEntity, bool>>? AnyOptionalPredicate<TEntity>()
    {
        return Arg.Any<Expression<Func<TEntity, bool>>?>();
    }

    private static Expression<Func<TEntity, object>>? AnyOrder<TEntity>()
    {
        return Arg.Any<Expression<Func<TEntity, object>>?>();
    }

    private static Expression<Func<TEntity, object>>[]? AnyIncludes<TEntity>()
    {
        return Arg.Any<Expression<Func<TEntity, object>>[]?>();
    }

    private static Func<TEntity, bool> Predicate<TEntity>(CallInfo call)
    {
        return call.ArgAt<Expression<Func<TEntity, bool>>>(0).Compile();
    }

    // GetListAsync: the predicate and the order are optional, the ascending flag follows the order
    private static List<TEntity> Query<TEntity>(List<TEntity> table, CallInfo call)
    {
        Expression<Func<TEntity, bool>>? predicate = call.ArgAt<Expression<Func<TEntity, bool>>?>(0);
        IEnumerable<TEntity> rows = predicate is null ? table : table.Where(predicate.Compile());

        Expression<Func<TEntity, object>>? orderBy = call.ArgAt<Expression<Func<TEntity, object>>?>(1);
        if (orderBy is not null)
        {
            Func<TEntity, object> key = orderBy.Compile();
            rows = call.ArgAt<bool>(2) ? rows.OrderBy(key) : rows.OrderByDescending(key);
        }

        return rows.ToList();
    }
}
