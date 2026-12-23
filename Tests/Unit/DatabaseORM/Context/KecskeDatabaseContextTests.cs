using DatabaseORM.Context;
using DatabaseORM.Model;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Tests.Unit.DatabaseORM.Context;

// The model is built without a database: the connection string is never opened. These check the hand-written parts of
// the context (KecskeDatabaseContext_Extended.cs), which a re-scaffold must not lose
public sealed class KecskeDatabaseContextTests : IDisposable
{
    private readonly KecskeDatabaseContext context = new(
        new DbContextOptionsBuilder<KecskeDatabaseContext>()
            .UseSqlServer("Server=localhost;Database=NotUsed;Integrated Security=true")
            .Options);

    public void Dispose()
    {
        context.Dispose();
    }

    // SQL Server's datetime comes back as DateTimeKind.Unspecified, which JSON writes without a "Z", so a browser reads it as
    // local time. Every DateTime column holds UTC, so every one is read as UTC
    [Fact]
    public void Model_EveryDateTimeProperty_IsReadAsUtc()
    {
        List<IProperty> dateTimeProperties = context.Model.GetEntityTypes()
            .SelectMany(entityType => entityType.GetProperties())
            .Where(property => property.ClrType == typeof(DateTime) || property.ClrType == typeof(DateTime?))
            .ToList();

        Assert.NotEmpty(dateTimeProperties);
        Assert.All(dateTimeProperties, property =>
        {
            ValueConverter? converter = property.GetValueConverter();
            Assert.NotNull(converter);

            DateTime read = (DateTime) converter.ConvertFromProvider(new DateTime(2026, 11, 27, 12, 0, 0, DateTimeKind.Unspecified))!;
            Assert.Equal(DateTimeKind.Utc, read.Kind);
            Assert.Equal(new DateTime(2026, 11, 27, 12, 0, 0, DateTimeKind.Utc), read);
        });
    }

    [Fact]
    public void Model_DateTimeWritten_IsStoredUnchanged()
    {
        ValueConverter converter = context.Model.FindEntityType(typeof(Account))!
            .FindProperty(nameof(Account.CreatedOnUtc))!
            .GetValueConverter()!;
        DateTime value = new(2026, 11, 27, 12, 0, 0, DateTimeKind.Utc);

        Assert.Equal(value, converter.ConvertToProvider(value));
    }
}
