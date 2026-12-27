namespace Backend.Communication.Internal;

// A price, an exchange rate or a price level, which counts until the day of the next one
public record DailyValue(DateOnly Date, double Value);
