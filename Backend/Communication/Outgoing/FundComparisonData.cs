namespace Backend.Communication.Outgoing;

public class FundComparisonData
{
    public required List<FundData> Funds { get; set; }

    // Hungary's consumer price level on the same weekdays as the funds' prices, also as multiples of the first one
    public required List<double> RelativePriceLevels { get; set; }
}
