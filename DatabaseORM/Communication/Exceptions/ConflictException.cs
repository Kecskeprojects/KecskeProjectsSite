namespace DatabaseORM.Communication.Exceptions;

public class ConflictException(string message) : ServiceException(message);
