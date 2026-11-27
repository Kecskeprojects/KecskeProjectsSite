using System.Text.RegularExpressions;
using DatabaseORM.Context;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Tests.Common.Tools;

namespace Tests.Unit.DatabaseORM.Context;

// The SSDT scripts are the source of truth and the context is scaffolded from the published database, so these fail when
// a script has a unique constraint or a trigger the context doesn't: the script was changed, but the database wasn't
// published and re-scaffolded since. Without a unique index the LocalDB tests can't see the constraint, and without a
// HasTrigger EF writes UPDATE statements that SQL Server rejects on that table. The model is built without a database
public sealed partial class KecskeDatabaseContextScaffoldTests : IDisposable
{
    private readonly KecskeDatabaseContext context = new(
        new DbContextOptionsBuilder<KecskeDatabaseContext>()
            .UseSqlServer("Server=localhost;Database=NotUsed;Integrated Security=true")
            .Options);

    public void Dispose()
    {
        context.Dispose();
    }

    [Fact]
    public void Model_UniqueIndexes_MatchTheTableScriptsUniqueConstraints()
    {
        List<string> inScripts = DatabaseProjectScripts.TableScripts()
            .SelectMany(script =>
            {
                string table = TableName().Match(script).Groups["table"].Value;
                return UniqueConstraint().Matches(script).Select(match =>
                    Describe(table, match.Groups["name"].Value, match.Groups["columns"].Value.Split(',').Select(ColumnName)));
            })
            .Order(StringComparer.Ordinal)
            .ToList();

        List<string> inModel = context.Model.GetEntityTypes()
            .SelectMany(entityType => entityType.GetIndexes()
                .Where(index => index.IsUnique)
                .Select(index => Describe(entityType.GetTableName()!, index.GetDatabaseName()!, index.Properties.Cast<IProperty>().Select(property => property.GetColumnName()))))
            .Order(StringComparer.Ordinal)
            .ToList();

        Assert.NotEmpty(inScripts);
        Assert.Equal(inScripts, inModel);
    }

    [Fact]
    public void Model_Triggers_MatchTheTriggerScripts()
    {
        List<string> inScripts = DatabaseProjectScripts.TriggerScripts()
            .Select(script => Trigger().Match(script))
            .Select(match => match.Success ? $"{match.Groups["table"].Value}.{match.Groups["name"].Value}" : "a script without a CREATE TRIGGER")
            .Order(StringComparer.Ordinal)
            .ToList();

        List<string> inModel = context.Model.GetEntityTypes()
            .SelectMany(entityType => entityType.GetDeclaredTriggers().Select(trigger => $"{entityType.GetTableName()}.{trigger.GetDatabaseName()}"))
            .Order(StringComparer.Ordinal)
            .ToList();

        Assert.Equal(inScripts, inModel);
    }

    private static string Describe(string table, string name, IEnumerable<string> columns)
    {
        return $"{table}.{name} ({string.Join(", ", columns)})";
    }

    // "[UserName] ASC" is UserName
    private static string ColumnName(string column)
    {
        return column.Trim().Split(' ')[0].Trim('[', ']');
    }

    [GeneratedRegex(@"CREATE\s+TABLE\s+(?:\[dbo\]\.)?\[(?<table>[^\]]+)\]", RegexOptions.IgnoreCase)]
    private static partial Regex TableName();

    [GeneratedRegex(@"CONSTRAINT\s+\[(?<name>[^\]]+)\]\s+UNIQUE(?:\s+(?:NON)?CLUSTERED)?\s*\((?<columns>[^)]*)\)", RegexOptions.IgnoreCase)]
    private static partial Regex UniqueConstraint();

    [GeneratedRegex(@"CREATE\s+TRIGGER\s+(?:\[dbo\]\.)?\[(?<name>[^\]]+)\]\s+ON\s+(?:\[dbo\]\.)?\[(?<table>[^\]]+)\]", RegexOptions.IgnoreCase)]
    private static partial Regex Trigger();
}
