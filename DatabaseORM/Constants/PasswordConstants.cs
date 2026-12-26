namespace DatabaseORM.Constants;

public static class PasswordConstants
{
    // Over twice .NET's own number, which makes a stolen hash as much slower to guess
    public const int HashIterationCount = 220_000;
}
