namespace Backend.Communication.Internal;

// One series of an OTP fund, as OTP publishes it
public class Fund
{
    // The international number of a security (ISIN), by which OTP tells every series apart
    public required string FundCode { get; set; }

    public required string Name { get; set; }

    // A letter, or empty for a fund with only one series
    public required string Series { get; set; }

    public required string Type { get; set; }
    public required string Currency { get; set; }
    public required DateOnly StartDate { get; set; }

    // The official one, from 1 to 7
    public int RiskLevel { get; set; }

    public string HoldingTime { get; set; } = "";

    // In the fund's own currency, the oldest first
    public List<DailyValue> Prices { get; set; } = [];
}
