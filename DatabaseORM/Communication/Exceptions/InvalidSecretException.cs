namespace DatabaseORM.Communication.Exceptions;

// A 400, as the frontend takes a 401 for an expired session and goes to the login page
public class InvalidSecretException(string message) : ServiceException(message);
