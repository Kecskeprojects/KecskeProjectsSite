namespace Backend.Communication.Outgoing;

public class FundData
{
    public required string FundCode { get; set; }
    public required string Name { get; set; }

    // The one of its series that is compared: a letter, or empty for a fund with only one
    public required string Series { get; set; }

    public required string Type { get; set; }

    // The fund's own: its figures are in HUF
    public required string Currency { get; set; }

    public required DateOnly StartDate { get; set; }
    public required DateOnly LastPriceDate { get; set; }

    // The official one, from 1 to 7
    public required int RiskLevel { get; set; }

    public required string HoldingTime { get; set; }

    public required List<FundFiguresData> Figures { get; set; }

    // How similarly it moves to each fund (1: always together, -1: always opposite), by the number of years and the fund's code
    public required Dictionary<int, Dictionary<string, double>> Similarities { get; set; }

    // The price in HUF on each weekday of the last ten years, as a multiple of the first one. A day without a price has the last one
    // before it, so every fund's end on the same day, and a young fund has fewer
    public required List<double> RelativePrices { get; set; }
}
