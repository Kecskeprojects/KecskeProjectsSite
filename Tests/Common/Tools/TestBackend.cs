using Backend;
using Backend.BackgroundServices;
using Backend.Communication.Internal;
using Backend.Interface.SystemServices;
using Backend.Logging;
using DatabaseORM.Constants;
using DatabaseORM.Enums;
using DatabaseORM.Interface.Repository;
using DatabaseORM.Interface.Service;
using DatabaseORM.Model;
using FirewallCompanion.Interface.SystemServices;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Routing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using NSubstitute;
using System.Net;
using Tests.Mocks.Database;
using Tests.Mocks.Media;

namespace Tests.Common.Tools;

/// <summary>
/// The backend's own services and pipeline (Program.ConfigureServices and ConfigurePipeline) on an in-memory server, with
/// test configuration from the start. Nothing reaches outside the test:
/// - the repositories answer from the lists below (RepositoryFakes), so no query reaches a database;
/// - the hosted services are removed, so the firewall watcher never runs and no log file is written;
/// - the firewall is a substitute (FirewallRules), which only records the addresses it is given;
/// - ffmpeg is a substitute too (Ffmpeg), which writes MediaToolFakes.Thumbnail for every file.
/// The services map through Mapster's global settings, so a test class using this joins MapsterGlobalSettingsCollection.
/// </summary>
public sealed class TestBackend : IAsyncDisposable
{
    // Every account's
    public const string Password = "correct horse";
    public const string RegistrationCode = "battery staple";

    // What is in StartWithAVideoAsync's a.mp4
    public static readonly byte[] Video = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

    private readonly WebApplication app;

    private TestBackend(string environment, IReadOnlyDictionary<string, string?>? settings, TimeProvider? timeProvider, IPAddress? remoteIpAddress)
    {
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
            [ConfigurationKeys.BaseFileDirectoryKey] = Files.FullPath,
            [ConfigurationKeys.RegistrationCodeKey] = RegistrationCode,
            [ConfigurationKeys.MaxUploadSizeInGBKey] = "1",
            [ConfigurationKeys.MaxDriveUsageInPercentKey] = "100",
        });
        if (settings is not null)
        {
            _ = builder.Configuration.AddInMemoryCollection(settings);
        }

        _ = builder.WebHost.UseTestServer();

        Program.ConfigureServices(builder.Configuration, builder.Services);
        RemoveHostedServices(builder.Services);

        _ = builder.Services.RemoveAll(typeof(IGenericRepository<>));
        Accounts = AddFakeTable<Account>(builder.Services, account => account.AccountId);
        Roles = AddFakeTable<Role>(builder.Services);
        FileDirectories = AddFakeTable<FileDirectory>(builder.Services);
        PermittedIpAddresses = AddFakeTable<PermittedIpAddress>(builder.Services);
        BlockedIpAddresses = AddFakeTable<BlockedIpAddress>(builder.Services);

        _ = builder.Services.Replace(ServiceDescriptor.Singleton(FirewallRules));
        _ = builder.Services.Replace(ServiceDescriptor.Singleton(Ffmpeg));
        if (timeProvider is not null)
        {
            _ = builder.Services.Replace(ServiceDescriptor.Singleton(timeProvider));
        }

        app = builder.Build();

        // A real server fills these in before any middleware runs. Without the limit, each request to an action with one logs a warning
        _ = app.Use((context, next) =>
        {
            context.Features.Set(Substitute.For<IHttpMaxRequestBodySizeFeature>());
            context.Connection.RemoteIpAddress = remoteIpAddress;
            return next(context);
        });

        Program.ConfigurePipeline(app);
    }

    // The base file directory of the shared files
    public TemporaryDirectory Files { get; } = new();

    public List<Account> Accounts { get; }

    // The roles there are to give; AddAccountAsync and ShareFileDirectory make their own
    public List<Role> Roles { get; }

    public List<FileDirectory> FileDirectories { get; }

    public List<PermittedIpAddress> PermittedIpAddresses { get; }

    public List<BlockedIpAddress> BlockedIpAddresses { get; }

    public IFirewallRuleService FirewallRules { get; } = Substitute.For<IFirewallRuleService>();

    public IMediaToolService Ffmpeg { get; } = MediaToolFakes.MakingThumbnails();

    // The routes the app answers, with their metadata, such as an action's attributes. TestServer enforces no request
    // size limit, so a test reads an action's limit here instead of sending a body over it
    public IReadOnlyList<Endpoint> Endpoints => app.Services.GetRequiredService<EndpointDataSource>().Endpoints;

    // The log entries written since the last call, at the file logger's default level (Warning) and above. They wait in
    // its queue, which no background service empties here, and taking them empties it
    public List<Log> TakeLogEntries()
    {
        FileLoggerLogStorage storage = app.Services.GetRequiredService<FileLoggerLogStorage>();
        List<Log> entries = [];
        while (storage.TryRead(out Log? entry))
        {
            entries.Add(entry);
        }

        return entries;
    }

    // settings adds configuration values to the test ones, or replaces them; timeProvider replaces the app's clock;
    // remoteIpAddress is the caller's address, which TestServer otherwise leaves empty
    public static async Task<TestBackend> StartAsync(
        string environment = EnvironmentConstants.Production,
        IReadOnlyDictionary<string, string?>? settings = null,
        TimeProvider? timeProvider = null,
        IPAddress? remoteIpAddress = null)
    {
        TestBackend backend = new(environment, settings, timeProvider, remoteIpAddress);
        await backend.app.StartAsync(TestContext.Current.CancellationToken);
        return backend;
    }

    // With "Videos" for the Admin role, a.mp4 in it, and the admin account "kecske"
    public static async Task<TestBackend> StartWithAVideoAsync()
    {
        TestBackend backend = await StartAsync();
        backend.ShareFileDirectory("Videos", "Admin");
        await File.WriteAllBytesAsync(backend.Files.PathOf("Videos", "a.mp4"), Video, TestContext.Current.CancellationToken);
        _ = await backend.AddAccountAsync("kecske", "Admin");
        return backend;
    }

    // Requests go to https://localhost, so HTTPS redirection leaves them alone
    public HttpClient CreateClient()
    {
        HttpClient client = app.GetTestClient();
        client.BaseAddress = new Uri("https://localhost");
        return client;
    }

    // Logs in through AccountController and returns a client that sends the login cookie back, as a browser would
    public async Task<HttpClient> CreateLoggedInClientAsync(string userName)
    {
        HttpClient client = CreateClient();
        using HttpResponseMessage response = await LoginAsync(client, userName);
        _ = response.EnsureSuccessStatusCode();
        KeepCookie(client, response);
        return client;
    }

    // The client sends the cookie of the answer from now on, in place of the one before
    public static void KeepCookie(HttpClient client, HttpResponseMessage response)
    {
        _ = client.DefaultRequestHeaders.Remove("Cookie");
        client.DefaultRequestHeaders.Add("Cookie", GetCookie(response).Split(';')[0]);
    }

    // With its attributes, such as httponly
    public static string GetCookie(HttpResponseMessage response)
    {
        return Assert.Single(response.Headers.GetValues("Set-Cookie"));
    }

    public static Task<HttpResponseMessage> LoginAsync(HttpClient client, string userName, string password = Password, bool rememberMe = false)
    {
        return client.PostAsync("/api/Account/Login", LoginForm(userName, password, rememberMe), TestContext.Current.CancellationToken);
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

    public static FormUrlEncodedContent RegisterForm(string userName, string password = Password, string registrationCode = RegistrationCode)
    {
        return new FormUrlEncodedContent([new("username", userName), new("password", password), new("registrationCode", registrationCode)]);
    }

    // Registers the account through AccountService, as the app does, then approves it and gives it its roles. The accounts
    // get the IDs 1, 2, ... in the order they are added. Returns the secret key, the only way to reset the password
    public async Task<string> AddAccountAsync(string userName, params string[] roleNames)
    {
        await using AsyncServiceScope scope = app.Services.CreateAsyncScope();
        string secretKey = await scope.ServiceProvider.GetRequiredService<IAccountService>().RegisterAsync(userName, Password, ipAddress: null);

        Account account = Accounts.Single(account => account.UserName == userName);
        account.AccountId = Accounts.Count;
        account.RegistrationStatus = (byte) RegistrationStatusEnum.Approved;
        foreach (string roleName in roleNames)
        {
            account.Roles.Add(new Role { Name = roleName });
        }

        return secretKey;
    }

    public async Task<HttpClient> AddLoggedInAccountAsync(string userName, params string[] roleNames)
    {
        _ = await AddAccountAsync(userName, roleNames);
        return await CreateLoggedInClientAsync(userName);
    }

    // Makes the file directory of the path ("Videos" or "Videos/Private"), and its row with the given roles (none: accessible to every
    // account). The settings allow its category from then on
    public void ShareFileDirectory(string path, params string[] roleNames)
    {
        _ = Files.CreateFileDirectory(path.Split('/'));
        string category = path.Split('/')[0];
        app.Configuration[$"{ConfigurationKeys.AllowedCategoriesKey}:{category}"] = category;

        FileDirectory fileDirectory = new() { FileDirectoryId = FileDirectories.Count + 1, Path = path };
        foreach (string roleName in roleNames)
        {
            fileDirectory.Roles.Add(new Role { Name = roleName });
        }

        FileDirectories.Add(fileDirectory);
    }

    public async ValueTask DisposeAsync()
    {
        await app.StopAsync(TestContext.Current.CancellationToken);
        await app.DisposeAsync();
        Files.Dispose();
    }

    // An empty table in place of the database's. keyOf is needed only where the app finds a row by its ID
    private static List<TEntity> AddFakeTable<TEntity>(IServiceCollection services, Func<TEntity, int>? keyOf = null)
        where TEntity : class
    {
        IGenericRepository<TEntity> repository = Substitute.For<IGenericRepository<TEntity>>();
        List<TEntity> rows = repository.HasRows();
        if (keyOf is not null)
        {
            repository.FindsRowsBy(rows, keyOf);
        }

        _ = services.AddSingleton(repository);
        return rows;
    }

    private static void RemoveHostedServices(IServiceCollection services)
    {
        for (int index = services.Count - 1; index >= 0; index--)
        {
            Type? implementation = services[index].ImplementationType;
            if (implementation == typeof(FirewallRuleExpirationWatcher)
                || implementation == typeof(FileLoggerBackgroundService))
            {
                services.RemoveAt(index);
            }
        }
    }
}
