namespace DatabaseORM.Communication.Exceptions;

public class NotFoundException(string message) : ServiceException(message);
