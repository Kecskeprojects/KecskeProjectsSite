using Microsoft.Extensions.DependencyInjection;
using Tests.Common.Tools;

namespace Tests.Integration.Database;

// What the test classes on a LocalDatabase share: each has one, which is emptied before every test. A test class joins
// MapsterGlobalSettingsCollection itself
public abstract class DatabaseTestBase(LocalDatabase database) : IClassFixture<LocalDatabase>, IAsyncLifetime
{
    protected LocalDatabase Database { get; } = database;

    public async ValueTask InitializeAsync()
    {
        await Database.ResetAsync();
        await AddRowsAsync();
    }

    public ValueTask DisposeAsync()
    {
        GC.SuppressFinalize(this);
        return ValueTask.CompletedTask;
    }

    // The rows every test of the class starts with
    protected virtual Task AddRowsAsync()
    {
        return Task.CompletedTask;
    }

    protected static TService GetService<TService>(AsyncServiceScope scope)
        where TService : notnull
    {
        return scope.ServiceProvider.GetRequiredService<TService>();
    }
}
