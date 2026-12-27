namespace Backend.Communication.Internal;

// What the fund comparison is calculated from
public class FundSources
{
    public required List<Fund> Funds { get; set; }

    // What one unit of each currency is worth in HUF, by the currency's code
    public required Dictionary<string, List<DailyValue>> ExchangeRates { get; set; }

    // Hungary's consumer price level of each month, dated to its last day. The inflation is how much it rises
    public required List<DailyValue> PriceLevels { get; set; }
}
