namespace Backend.Communication.Internal;

// What the fund comparison is calculated from
public class FundSources
{
    public required List<Fund> Funds { get; set; }

    // What one unit of each currency is worth in HUF, by the currency's code
    public required Dictionary<string, List<DailyValue>> ExchangeRates { get; set; }

    // Hungary's price level at the end of each month
    public required List<DailyValue> Inflation { get; set; }
}
