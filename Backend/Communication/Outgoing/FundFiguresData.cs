namespace Backend.Communication.Outgoing;

// How a fund did in HUF over this many years. Each but the yield for the risk is a fraction: 0.05 is 5%
public class FundFiguresData
{
    public required int Years { get; set; }

    public required double YearlyYield { get; set; }
    public required double YearlyYieldAfterInflation { get; set; }

    // How much its yield changes from week to week, scaled up to a year: the higher, the less steady it is
    public required double Volatility { get; set; }

    // From a highest price to the lowest one after it, so it is negative
    public required double LargestFall { get; set; }

    // How much more it made each year than the money market fund, for each percent of volatility (the Sharpe ratio)
    public required double YieldForRisk { get; set; }

    // These two cover its whole history. For those who bought it on any day and kept it for this many years: how many lost money,
    // and the worst yield.
    // Nothing if it isn't at least a year older than that, as they bought it on a few days only
    public required double? LosingPeriodShare { get; set; }
    public required double? WorstPeriodYearlyYield { get; set; }
}
