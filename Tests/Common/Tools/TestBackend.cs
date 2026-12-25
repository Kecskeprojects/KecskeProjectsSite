using Backend;
using Backend.BackgroundServices;
using Backend.Communication.Internal;
using Backend.Constants;
using Backend.Interface.SystemServices;
using Backend.Logging;
using DatabaseORM.Constants;
using DatabaseORM.Enums;
using DatabaseORM.Interface.Repository;
using DatabaseORM.Model;
using DatabaseORM.Service;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using NetFwTypeLib;
using NSubstitute;
using System.Net;
using Tests.Mocks.Database;
using Tests.Mocks.Firewall;
using Tests.Mocks.Media;

namespace Tests.Common.Tools;

/// <summary>
/// The backend's own services and pipeline (Program.ConfigureServices and ConfigurePipeline) on an in-memory server, with
/// test configuration from the start. Nothing reaches outside the test:
/// - the repositories answer from the lists below (RepositoryFakes), so no query reaches a database;
/// - the hosted services are removed, so the firewall watcher never runs and no log file is written;
/// - the firewall is a substitute (FirewallRules), so an admin's whitelisting changes the two rules below instead of
///   this PC's firewall;
/// - ffmpeg is a substitute too (Ffmpeg), which writes MediaToolFakes.Thumbnail for every file.
/// The services map through Mapster's global settings, so a test class using this joins MapsterGlobalSettingsCollection.
/// </summary>
public sealed class TestBackend : IAsyncDisposable
{
    private readonly WebApplication app;
    private readonly IGenericRepository<Account> accountRepository;
    private readonly IGenericRepository<Role> roleRepository;

    private TestBackend(
        WebApplication app,
        TemporaryDirectory files,
        IGenericRepository<Account> accountRepository,
        IGenericRepository<Role> roleRepository,
        List<Account> accounts,
        List<Role> roles,
        List<FileDirectory> fileDirectories,
        List<PermittedIpAddress> permittedIpAddresses,
        List<BlockedIpAddress> blockedIpAddresses,
        IFirewallRuleService firewallRules,
        IMediaToolService ffmpeg)
    {
        this.app = app;
        this.accountRepository = accountRepository;
        this.roleRepository = roleRepository;
        Files = files;
        Accounts = accounts;
        Roles = roles;
        FileDirectories = fileDirectories;
        PermittedIpAddresses = permittedIpAddresses;
        BlockedIpAddresses = blockedIpAddresses;
        FirewallRules = firewallRules;
        Ffmpeg = ffmpeg;
    }

    // The base file directory of the shared files
    public TemporaryDirectory Files { get; }

    public List<Account> Accounts { get; }

    // The roles there are to give; AddAccountAsync and ShareFileDirectory make their own
    public List<Role> Roles { get; }

    public List<FileDirectory> FileDirectories { get; }

    public List<PermittedIpAddress> PermittedIpAddresses { get; }

    public List<BlockedIpAddress> BlockedIpAddresses { get; }

    // Runs each change on TcpRule and UdpRule; a test can make it fail with Returns(false)
    public IFirewallRuleService FirewallRules { get; }

    public INetFwRule TcpRule { get; } = FirewallFakes.RuleWith(FirewallConstants.DefaultRemoteAddress);

    public INetFwRule UdpRule { get; } = FirewallFakes.RuleWith(FirewallConstants.DefaultRemoteAddress);

    // MediaToolFakes.MakingThumbnails
    public IMediaToolService Ffmpeg { get; }

    // The routes the app answers, with their metadata, such as an action's attributes. TestServer has no request size
    // limit, so a test reads an action's limit here instead of sending a body over it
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
            [ConfigurationKeys.BaseFileDirectoryKey] = files.FullPath,
        });
        if (settings is not null)
        {
            _ = builder.Configuration.AddInMemoryCollection(settings);
        }

        _ = builder.WebHost.UseTestServer();

        Program.ConfigureServices(builder.Configuration, builder.Services);
        RemoveHostedServices(builder.Services);

        IGenericRepository<Account> accountRepository = Substitute.For<IGenericRepository<Account>>();
        List<Account> accounts = accountRepository.HasRows();
        accountRepository.FindsRowsBy(accounts, account => account.AccountId);
        IGenericRepository<Role> roleRepository = Substitute.For<IGenericRepository<Role>>();
        List<Role> roles = roleRepository.HasRows();
        IGenericRepository<FileDirectory> fileDirectoryRepository = Substitute.For<IGenericRepository<FileDirectory>>();
        List<FileDirectory> fileDirectories = fileDirectoryRepository.HasRows();
        IGenericRepository<PermittedIpAddress> ipAddressRepository = Substitute.For<IGenericRepository<PermittedIpAddress>>();
        List<PermittedIpAddress> permittedIpAddresses = ipAddressRepository.HasRows();
        IGenericRepository<BlockedIpAddress> blockedIpAddressRepository = Substitute.For<IGenericRepository<BlockedIpAddress>>();
        List<BlockedIpAddress> blockedIpAddresses = blockedIpAddressRepository.HasRows();

        _ = builder.Services.RemoveAll(typeof(IGenericRepository<>));
        _ = builder.Services.AddSingleton(accountRepository);
        _ = builder.Services.AddSingleton(roleRepository);
        _ = builder.Services.AddSingleton(fileDirectoryRepository);
        _ = builder.Services.AddSingleton(ipAddressRepository);
        _ = builder.Services.AddSingleton(blockedIpAddressRepository);

        IFirewallRuleService firewallRules = Substitute.For<IFirewallRuleService>();
        _ = builder.Services.RemoveAll<IFirewallRuleService>();
        _ = builder.Services.AddSingleton(firewallRules);

        IMediaToolService ffmpeg = MediaToolFakes.MakingThumbnails();
        _ = builder.Services.RemoveAll<IMediaToolService>();
        _ = builder.Services.AddSingleton(ffmpeg);

        if (timeProvider is not null)
        {
            _ = builder.Services.RemoveAll<TimeProvider>();
            _ = builder.Services.AddSingleton(timeProvider);
        }

        WebApplication app = builder.Build();
        if (remoteIpAddress is not null)
        {
            // A real server fills it in before any middleware runs
            _ = app.Use((context, next) =>
            {
                context.Connection.RemoteIpAddress = remoteIpAddress;
                return next(context);
            });
        }

        Program.ConfigurePipeline(app);
        await app.StartAsync(TestContext.Current.CancellationToken);

        TestBackend backend = new(app, files, accountRepository, roleRepository, accounts, roles, fileDirectories, permittedIpAddresses, blockedIpAddresses, firewallRules, ffmpeg);
        firewallRules.ChangesRules(backend.TcpRule, backend.UdpRule);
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
    public async Task<HttpClient> CreateLoggedInClientAsync(string userName, string password)
    {
        HttpClient client = CreateClient();
        using HttpResponseMessage response = await LoginAsync(client, userName, password);
        _ = response.EnsureSuccessStatusCode();

        string cookie = response.Headers.GetValues("Set-Cookie").Single().Split(';')[0];
        client.DefaultRequestHeaders.Add("Cookie", cookie);
        return client;
    }

    public static Task<HttpResponseMessage> LoginAsync(HttpClient client, string userName, string password, bool rememberMe = false)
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

    // Registers the account through AccountService, as the app does, then approves it and gives it its roles. The accounts
    // get the IDs 1, 2, ... in the order they are added. Returns the secret key, the only way to reset the password
    public async Task<string> AddAccountAsync(string userName, string password, params string[] roleNames)
    {
        string secretKey = await new AccountService(accountRepository, roleRepository).RegisterAsync(userName, password, ipAddress: null);

        Account account = Accounts.Single(account => account.UserName == userName);
        account.AccountId = Accounts.Count;
        account.RegistrationStatus = (byte) RegistrationStatusEnum.Approved;
        foreach (string roleName in roleNames)
        {
            account.Roles.Add(new Role { Name = roleName });
        }

        return secretKey;
    }

    // Makes the file directory of the path ("Videos" or "Videos/Private"), and its row with the given roles (none: accessible to every
    // account)
    public void ShareFileDirectory(string path, params string[] roleNames)
    {
        _ = Files.CreateFileDirectory(path.Split('/'));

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
