using DatabaseORM.Model;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace DatabaseORM.Context;

public partial class KecskeDatabaseContext
{
    // SQL Server's datetime has no time zone, so EF reads it back as DateTimeKind.Unspecified, which System.Text.Json writes
    // without a "Z" and a browser then reads as local time. Every DateTime column here holds UTC (the *OnUtc columns, filled
    // by GETUTCDATE() or DateTime.UtcNow), so the values read are marked as UTC. Values are written as they are.
    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        _ = configurationBuilder.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();
    }

    [System.Diagnostics.CodeAnalysis.SuppressMessage("Performance", "CA1822:Mark members as static", Justification = "The other partial class is generated code")]
    partial void OnModelCreatingPartial(ModelBuilder modelBuilder)
    {
        _ = modelBuilder.Entity<Role>(entity =>
        {
            _ = entity
                .HasMany(d => d.Accounts)
                .WithMany(p => p.Roles)
                .UsingEntity<AccountRole>();

            _ = entity
                .HasMany(d => d.FileDirectories)
                .WithMany(p => p.Roles)
                .UsingEntity<FileDirectoryRole>();
        });
    }

    private sealed class UtcDateTimeConverter() : ValueConverter<DateTime, DateTime>(
        value => value,
        value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
}
