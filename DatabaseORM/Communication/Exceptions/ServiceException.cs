namespace DatabaseORM.Communication.Exceptions;

// Its message reaches the client, so it must be safe to show; ErrorLoggingFilterAttribute gives each subclass its status code
public abstract class ServiceException(string message) : Exception(message);
