using Backend.ApiServices;
using Backend.Authentication;
using Backend.BackgroundServices;
using Backend.Communication.Outgoing;
using Backend.Constants;
using Backend.Interface.SystemServices;
using Backend.Middleware;
using Backend.SystemServices;
using Backend.Tools.Extensions;
using DatabaseORM;
using DatabaseORM.Constants;
using DatabaseORM.Tools.Extensions;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Cors.Infrastructure;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System.Threading.RateLimiting;

namespace Backend;

public static class Program
{
    // The log category of the rate limiter's refusals
    private const string RateLimitLogCategory = "Backend.RateLimiting";

    public static void Main(string[] args)
    {
        WebApplicationBuilder builder = WebApplication.CreateBuilder(args);

        // Add services to the container
        ConfigureServices(builder.Configuration, builder.Services);

        WebApplication app = builder.Build();

        ConfigurePipeline(app);

        app.Logger.LogInformation("Starting Kecske Backend");
        app.Run();
    }

    // The endpoints and the middleware. A request passes the middleware in the order they are added here, so the order
    // matters, as the comments below say. Internal for the tests that run the pipeline in memory (Integration/Pipeline)
    internal static void ConfigurePipeline(WebApplication app)
    {
        if (app.Configuration.IsProduction())
        {
            _ = app.MapGet("/", () => "The backend is running, now shoo!");
        }
        else
        {
            //Swagger is only available during development
            _ = app.MapOpenApi();
            _ = app.UseSwaggerUI(options =>
            {
                options.SwaggerEndpoint("/openapi/v1.json", "v1");
            });
        }

        string[] frontendDomains = app.Configuration.GetSection(ConfigurationKeys.FrontendDomains).Get<string[]>()
            ?? throw new InvalidOperationException("FrontendDomain configuration value is missing");

        // Security headers - runs before other middleware so every response gets them
        _ = app.UseMiddleware<SecurityHeadersMiddleware>();

        _ = app.UseCors(policy => ConfigureCors(policy, frontendDomains));

        // Must come after UseCors, otherwise rejected (429) responses lack CORS headers and the frontend can't read them
        _ = app.UseRateLimiter();

        _ = app.UseHttpsRedirection();

        // Authentication first: authorization checks the roles that authentication reads from the login cookie
        _ = app.UseAuthentication();
        _ = app.UseAuthorization();

        _ = app.MapControllers();
    }

    // Every service the app registers. Internal for the test that builds the container (ServiceRegistrationTests)
    internal static void ConfigureServices(ConfigurationManager configuration, IServiceCollection services)
    {
        bool isProduction = configuration.IsProduction();

        //Removing built-in logging providers and setting custom file logging configuration
        _ = services.AddLogging(logging => logging.ClearProviders().AddFileLogger());

        _ = services.AddControllers()
            .ConfigureApiBehaviorOptions(options => options.InvalidModelStateResponseFactory = InvalidModelStateResponse);

        _ = services.AddOpenApi();

        //Background service responsible for transferring ILogger entries into permanent file logs
        _ = services.AddHostedService<FileLoggerBackgroundService>();

        //Background service for custom RDP connection solution using temporary firewall rules
        //this service is responsible for removing expired firewall rules from the system
        _ = services.AddHostedService<FirewallRuleExpirationWatcher>();

        //Background service that deletes the hidden partial files of failed or abandoned uploads
        _ = services.AddHostedService<PartialUploadCleanupService>();

        //Custom authorization overriding built in microsoft cookie authentication
        _ = services.AddTransient<AuthorizationCookieManager>();

        //Custom handler for endpoints that require authentication
        _ = services.AddSingleton<CustomCookieAuthenticationEvents>();

        //Rate limiting, applied with [EnableRateLimiting(RateLimitPolicies.X)] on controllers or actions
        _ = services.AddRateLimiter(ConfigureRateLimiter);

        //The clock, injected instead of reading DateTime.UtcNow, so that time-dependent logic can be tested with a fake one
        _ = services.AddSingleton(TimeProvider.System);

        //Services
        _ = services.AddScoped<FileStorageService>();
        _ = services.AddScoped<FirewallApiService>();

        //Windows itself: the firewall rules and the open RDP connections, behind interfaces so the tests can replace them
        _ = services.AddSingleton<IFirewallRuleService, FirewallRuleService>();
        _ = services.AddSingleton<IRdpConnectionService, RdpConnectionService>();

        //Authentication
        _ = services
            .AddAuthentication(options => options.DefaultScheme = CookieAuthenticationDefaults.AuthenticationScheme)
            .AddCookie(CookieAuthenticationDefaults.AuthenticationScheme, options => ConfigureCookieAuthentication(options, isProduction));

        DatabaseStartup.ConfigureDatabaseServices(configuration, services);
    }

    #region Configuration Methods
    // [ApiController] answers a request that fails its validation attributes (such as CredentialsData's [Length]) with a 400
    // before the action runs. Its default body is a ProblemDetails, but the frontend shows the "error" of a
    // GenericResponse, so the messages go into one; otherwise the user sees no reason at all. Internal for its test
    internal static BadRequestObjectResult InvalidModelStateResponse(ActionContext context)
    {
        List<string> messages = context.ModelState.Values
            .SelectMany(entry => entry.Errors)
            .Select(error => error.ErrorMessage)
            .Where(message => !string.IsNullOrWhiteSpace(message))
            .Distinct()
            .ToList();

        string error = messages.Count > 0 ? string.Join(" ", messages) : "The request is not valid.";
        return new BadRequestObjectResult(new GenericResponse(error, isError: true));
    }

    private static void ConfigureCors(CorsPolicyBuilder policy, string[] frontendDomains)
    {
        _ = policy
            .WithOrigins(frontendDomains)
            .AllowCredentials()
            // Only what the API uses: its actions are GET, POST and PUT (add DELETE with the first endpoint that needs
            // it), and the frontend sends no header but Content-Type, since the login is a cookie
            .WithMethods("GET", "POST", "PUT")
            .WithHeaders("Content-Type")
            .WithExposedHeaders("Content-Disposition")
            .SetPreflightMaxAge(TimeSpan.FromMinutes(10));
    }

    private static void ConfigureRateLimiter(RateLimiterOptions options)
    {
        options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
        options.OnRejected = OnRateLimitRejected;

        _ = options.AddPolicy(RateLimitPolicies.Authentication, httpContext =>
            RateLimitPartition.GetFixedWindowLimiter(
                httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = RateLimitPolicies.AuthenticationPermitLimit,
                    Window = RateLimitPolicies.AuthenticationWindow,
                    QueueLimit = 0
                }));
    }

    //Logs the rejection and returns it in the usual GenericResponse format, so the frontend can display it
    private static async ValueTask OnRateLimitRejected(OnRejectedContext context, CancellationToken cancellationToken)
    {
        HttpContext httpContext = context.HttpContext;

        // One warning per refused request, so the log shows which address kept trying (a password guessed over and
        // over) and how often; a static class can't be an ILogger<T>'s category, hence the factory
        ILogger logger = httpContext.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger(RateLimitLogCategory);
        logger.LogWarning(
            "Refused a request over the rate limit: {Method} {Path} from {IpAddress}",
            httpContext.Request.Method,
            httpContext.Request.Path,
            httpContext.Connection.RemoteIpAddress?.ToString() ?? "an unknown address");

        string message = "Too many attempts. Please try again later.";
        if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out TimeSpan retryAfter))
        {
            int seconds = (int) Math.Ceiling(retryAfter.TotalSeconds);
            httpContext.Response.Headers.RetryAfter = seconds.ToString();
            message = $"Too many attempts. Please try again in {seconds} seconds.";
        }

        await httpContext.Response.WriteAsJsonAsync(new GenericResponse(message, isError: true), cancellationToken);
    }

    private static void ConfigureCookieAuthentication(CookieAuthenticationOptions options, bool isProduction)
    {
        options.Cookie.HttpOnly = true;
        options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
        options.Cookie.SameSite = isProduction
            ? SameSiteMode.Strict
            : SameSiteMode.None; //Chrome checks the Same Site mode of the cookie, otherwise the site cannot be tested in chrome
        options.EventsType = typeof(CustomCookieAuthenticationEvents);
        options.ExpireTimeSpan = AuthenticationConstants.LoginLifetime;
        options.SlidingExpiration = true;
    }
    #endregion
}
