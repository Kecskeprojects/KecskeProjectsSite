namespace Tests.Common.Tools;

// A clock the test moves by hand, for code that reads TimeProvider, including the framework's (the login cookie's expiry)
public sealed class AdjustableTimeProvider(DateTimeOffset start) : TimeProvider
{
    public DateTimeOffset Now { get; private set; } = start;

    public override DateTimeOffset GetUtcNow()
    {
        return Now;
    }

    public void Advance(TimeSpan time)
    {
        Now += time;
    }
}
