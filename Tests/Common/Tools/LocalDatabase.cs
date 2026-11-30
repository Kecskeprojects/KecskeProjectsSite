using DatabaseORM;
using DatabaseORM.Constants;
using DatabaseORM.Context;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Tests.Common.Tools;

// A database of its own on LocalDB's MSSQLLocalDB instance, for what only SQL Server itself shows: the case-insensitive
// collation, the Includes, the constraints and triggers, and whether EF can translate a query at all. It is created from
// the scaffolded model (with its collation, keys, unique indexes and defaults), gets the triggers from the SSDT scripts,
// and is dropped at the end. A test class gets one as a class fixture and empties it with ResetAsync before each test. The services come from DatabaseStartup, as in the app, so the
// real repository and the retry strategy run; DatabaseStartup also registers the Mapster mappings into the global
// settings, so a test class using this joins MapsterGlobalSettingsCollection.
public sealed class LocalDatabase : IAsyncLifetime
{
    // The services read it as long as they live, so it is disposed with them
    private readonly ConfigurationManager configuration = new();
    private ServiceProvider? services;

    public string ConnectionString { get; } =
        $"Server=(localdb)\\MSSQLLocalDB;Database=KecskeTests_{Guid.NewGuid():N};Integrated Security=true;TrustServerCertificate=true";

    public async ValueTask InitializeAsync()
    {
        // Development, so GenericRepository.CheckQueryString builds each query's SQL too
        _ = configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            [$"ConnectionStrings:{ConfigurationKeys.DatabaseConnection}"] = ConnectionString,
            [ConfigurationKeys.Environment] = EnvironmentConstants.Development,
        });

        ServiceCollection collection = new();
        _ = collection.AddLogging();
        _ = collection.AddSingleton<IConfiguration>(configuration);
        DatabaseStartup.ConfigureDatabaseServices(configuration, collection);
        services = collection.BuildServiceProvider(new ServiceProviderOptions { ValidateScopes = true });

        await using AsyncServiceScope scope = NewScope();
        KecskeDatabaseContext context = Context(scope);
        _ = await context.Database.EnsureCreatedAsync(TestContext.Current.CancellationToken);

        // The model knows the triggers only by name (HasTrigger), so EnsureCreated doesn't create them
        foreach (string script in DatabaseProjectScripts.TriggerScripts())
        {
            _ = await context.Database.ExecuteSqlRawAsync(script, TestContext.Current.CancellationToken);
        }
    }

    // A scope of its own for each call, as a request has, so every service gets a fresh DbContext
    public AsyncServiceScope NewScope()
    {
        return services!.CreateAsyncScope();
    }

    public static KecskeDatabaseContext Context(AsyncServiceScope scope)
    {
        return scope.ServiceProvider.GetRequiredService<KecskeDatabaseContext>();
    }

    // Saves the rows the way earlier requests would have left them
    public async Task AddAsync(params object[] rows)
    {
        await using AsyncServiceScope scope = NewScope();
        KecskeDatabaseContext context = Context(scope);
        context.AddRange(rows);
        _ = await context.SaveChangesAsync(TestContext.Current.CancellationToken);
    }

    // Empties every table, with the foreign keys switched off meanwhile so the order doesn't matter
    public async Task ResetAsync()
    {
        await using AsyncServiceScope scope = NewScope();
        KecskeDatabaseContext context = Context(scope);
        List<string> tables = context.Model.GetEntityTypes()
            .Select(type => type.GetTableName())
            .OfType<string>()
            .Distinct()
            .Select(table => $"[dbo].[{table}]")
            .ToList();

        IEnumerable<string> statements = tables.Select(table => $"ALTER TABLE {table} NOCHECK CONSTRAINT ALL;")
            .Concat(tables.Select(table => $"DELETE FROM {table};"))
            .Concat(tables.Select(table => $"ALTER TABLE {table} WITH CHECK CHECK CONSTRAINT ALL;"));
        _ = await context.Database.ExecuteSqlRawAsync(string.Join(Environment.NewLine, statements), TestContext.Current.CancellationToken);
    }

    public async ValueTask DisposeAsync()
    {
        if (services is not null)
        {
            await using (AsyncServiceScope scope = NewScope())
            {
                _ = await Context(scope).Database.EnsureDeletedAsync();
            }

            await services.DisposeAsync();
        }

        configuration.Dispose();
    }
}
