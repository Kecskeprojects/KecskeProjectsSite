namespace Backend.Communication.Outgoing;

public class FundData
{
    public required string FundCode { get; set; }
    public required string Name { get; set; }
    public required string Type { get; set; }

    // The fund's own: its figures are in HUF
    public required string Currency { get; set; }

    public required DateOnly StartDate { get; set; }
    public required DateOnly LastPriceDate { get; set; }

    // The official one, from 1 to 7
    public required int RiskLevel { get; set; }

    public required string HoldingTime { get; set; }

    public required List<FundFiguresData> Figures { get; set; }
}
