using Backend;
using Backend.ApiServices;
using Backend.HostedServices;
using DatabaseORM.Constants;
using DatabaseORM.Interface.Repository;
using DatabaseORM.Model;
using DatabaseORM.Service;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using NSubstitute;
using System.Runtime.Versioning;
using Tests.Mocks.Database;

namespace Tests.Common.Tools;

/// <summary>
/// The backend's own services and pipeline (Program.ConfigureServices and ConfigurePipeline) on an in-memory server, with
/// test configuration from the start. Nothing reaches outside the test:
/// - the repositories answer from the lists below (RepositoryFakes), so no query reaches a database;
/// - the hosted services are removed, so the firewall watcher never runs and no log file is written;
/// - FirewallApiService is removed too, so even an admin's request to SecurityController fails instead of editing this
///   PC's firewall.
/// The services map through Mapster's global settings, so a test class using this joins MapsterGlobalSettingsCollection.
/// </summary>
[SupportedOSPlatform("windows")]
public sealed class TestBackend : IAsyncDisposable
{
    public const string FrontendOrigin = "https://frontend.test";

    private readonly WebApplication app;
    private readonly IGenericRepository<Account> accountRepository;

    private TestBackend(
        WebApplication app,
        TemporaryDirectory files,
        IGenericRepository<Account> accountRepository,
        List<Account> accounts,
        List<FileDirectory> fileDirectories)
    {
        this.app = app;
        this.accountRepository = accountRepository;
        Files = files;
        Accounts = accounts;
        FileDirectories = fileDirectories;
    }

    // The base folder of the shared files
    public TemporaryDirectory Files { get; }

    public List<Account> Accounts { get; }

    public List<FileDirectory> FileDirectories { get; }

    // settings adds configuration values to the test ones, or replaces them; timeProvider replaces the app's clock
    public static async Task<TestBackend> StartAsync(
        string environment = EnvironmentConstants.Production,
        IReadOnlyDictionary<string, string?>? settings = null,
        TimeProvider? timeProvider = null)
    {
        TemporaryDirectory files = new();
        WebApplicationBuilder builder = WebApplication.CreateBuilder(new WebApplicationOptions
        {
            // MVC looks for the controllers in the application's assembly
            ApplicationName = typeof(Program).Assembly.GetName().Name,
            EnvironmentName = Environments.Production,
        });

        // Only these values, not the developer's appsettings.json or user secrets
        builder.Configuration.Sources.Clear();
        _ = builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            [$"ConnectionStrings:{ConfigurationKeys.DatabaseConnection}"] = "Server=localhost;Database=NotUsed;Integrated Security=true",
            [ConfigurationKeys.Environment] = environment,
            [$"{ConfigurationKeys.FrontendDomains}:0"] = FrontendOrigin,
            [ConfigurationKeys.BaseFileDirectoryKey] = files.FullPath,
        });
        if (settings is not null)
        {
            _ = builder.Configuration.AddInMemoryCollection(settings);
        }

        _ = builder.WebHost.UseTestServer();

        Program.ConfigureServices(builder.Configuration, builder.Services);
        RemoveWhatReachesOutside(builder.Services);

        IGenericRepository<Account> accountRepository = Substitute.For<IGenericRepository<Account>>();
        List<Account> accounts = accountRepository.HasRows();
        accountRepository.FindsRowsBy(accounts, account => account.AccountId);
        IGenericRepository<FileDirectory> directoryRepository = Substitute.For<IGenericRepository<FileDirectory>>();
        List<FileDirectory> fileDirectories = directoryRepository.HasRows();
        IGenericRepository<PermittedIpAddress> ipAddressRepository = Substitute.For<IGenericRepository<PermittedIpAddress>>();
        _ = ipAddressRepository.HasRows();

        builder.Services.RemoveAll(typeof(IGenericRepository<>));
        _ = builder.Services.AddSingleton(accountRepository);
        _ = builder.Services.AddSingleton(directoryRepository);
        _ = builder.Services.AddSingleton(ipAddressRepository);

        if (timeProvider is not null)
        {
            builder.Services.RemoveAll<TimeProvider>();
            _ = builder.Services.AddSingleton(timeProvider);
        }

        WebApplication app = builder.Build();
        Program.ConfigurePipeline(app);
        await app.StartAsync(TestContext.Current.CancellationToken);

        return new TestBackend(app, files, accountRepository, accounts, fileDirectories);
    }

    // Requests go to https://localhost, so HTTPS redirection leaves them alone
    public HttpClient CreateClient()
    {
        HttpClient client = app.GetTestClient();
        client.BaseAddress = new Uri("https://localhost");
        return client;
    }

    // Logs in through AccountController and returns a client that sends the login cookie back, as a browser would
    public async Task<HttpClient> CreateLoggedInClientAsync(string userName, string password)
    {
        HttpClient client = CreateClient();
        using HttpResponseMessage response = await client.PostAsync("/api/Account/Login", LoginForm(userName, password), TestContext.Current.CancellationToken);
        _ = response.EnsureSuccessStatusCode();

        string cookie = response.Headers.GetValues("Set-Cookie").Single().Split(';')[0];
        client.DefaultRequestHeaders.Add("Cookie", cookie);
        return client;
    }

    // As the login form sends it; a checked "Remember me" adds rememberMe=true, an unchecked one sends nothing
    public static FormUrlEncodedContent LoginForm(string userName, string password, bool rememberMe = false)
    {
        List<KeyValuePair<string, string>> fields = [new("UserName", userName), new("Password", password)];
        if (rememberMe)
        {
            fields.Add(new("rememberMe", "true"));
        }

        return new FormUrlEncodedContent(fields);
    }

    // Registers the account through AccountService, as the app does, then approves it and gives it its roles. The accounts
    // get the IDs 1, 2, ... in the order they are added. Returns the secret key, the only way to reset the password
    public async Task<string> AddAccountAsync(string userName, string password, params string[] roleNames)
    {
        string secretKey = await new AccountService(accountRepository).RegisterAsync(userName, password);

        Account account = Accounts.Single(account => account.UserName == userName);
        account.AccountId = Accounts.Count;
        account.IsRegistrationApproved = true;
        foreach (string roleName in roleNames)
        {
            account.Roles.Add(new Role { Name = roleName });
        }

        return secretKey;
    }

    // A category folder in the base folder, and its FileDirectory row with the given roles (none: open to every account)
    public void AddCategory(string relativePath, params string[] roleNames)
    {
        _ = Files.CreateFolder(relativePath);

        FileDirectory category = new() { FileDirectoryId = FileDirectories.Count + 1, RelativePath = relativePath, DisplayName = $"{relativePath} display name" };
        foreach (string roleName in roleNames)
        {
            category.Roles.Add(new Role { Name = roleName });
        }

        FileDirectories.Add(category);
    }

    public async ValueTask DisposeAsync()
    {
        await app.StopAsync(TestContext.Current.CancellationToken);
        await app.DisposeAsync();
        Files.Dispose();
    }

    private static void RemoveWhatReachesOutside(IServiceCollection services)
    {
        for (int index = services.Count - 1; index >= 0; index--)
        {
            Type? implementation = services[index].ImplementationType;
            if (implementation == typeof(FirewallRuleExpirationWatcher) || implementation == typeof(FileLoggerBackgroundService))
            {
                services.RemoveAt(index);
            }
        }

        services.RemoveAll<FirewallApiService>();
    }
}
