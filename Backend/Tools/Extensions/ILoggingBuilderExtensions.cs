using Backend.Logging;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Backend.Tools.Extensions;

//Used to override the default logging configuration and add the custom FileLoggerProvider to the logging system
public static class FileLoggerExtensions
{
    //Custom extension method to add the FileLoggerProvider to the logging system
    public static ILoggingBuilder AddFileLogger(this ILoggingBuilder builder)
    {
        // One queue shared by the loggers and FileLoggerBackgroundService
        builder.Services.TryAddSingleton<FileLoggerLogStorage>();
        builder.Services.TryAddEnumerable(ServiceDescriptor.Singleton<ILoggerProvider, FileLoggerProvider>());

        return builder;
    }
}
