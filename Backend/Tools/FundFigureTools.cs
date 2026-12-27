using Backend.Communication.Internal;
using Backend.Communication.Outgoing;
using Backend.Constants;

namespace Backend.Tools;

// Calculates how the funds did, in HUF
public static class FundFigureTools
{
    private static readonly Comparer<DailyValue> byDate = Comparer<DailyValue>.Create((a, b) => a.Date.CompareTo(b.Date));

    // One for each number of years, as far as the fund's history goes
    public static List<FundFiguresData> CalculateFigures(Fund fund, FundSources sources)
    {
        List<DailyValue> prices = ConvertToHUF(fund, sources);
        DateOnly firstDate = prices[0].Date;
        DateOnly lastDate = prices[^1].Date;
        return FundConstants.YearsToCompare
            .Where(years => lastDate.AddYears(-years) >= firstDate)
            .Select(years => CalculateFigures(prices, years, sources))
            .ToList();
    }

    private static FundFiguresData CalculateFigures(List<DailyValue> prices, int years, FundSources sources)
    {
        DateOnly endDate = prices[^1].Date;
        DateOnly startDate = endDate.AddYears(-years);
        List<DailyValue> pricesOfLastYears = prices[GetIndex(prices, startDate)..];
        List<DailyValue> cashFundPrices = sources.Funds.First(fund => fund.FundCode == FundConstants.CashFundCode).Prices;

        double yearlyYield = GetYearlyChange(prices, endDate, years);
        double yearlyInflation = GetYearlyChange(sources.Inflation, endDate, years);
        double yearlyCashYield = GetYearlyChange(cashFundPrices, endDate, years);
        double volatility = GetVolatility(pricesOfLastYears);
        List<double> holdingPeriodYields = GetHoldingPeriodYields(prices, years);

        return new FundFiguresData
        {
            Years = years,
            YearlyYield = yearlyYield,
            // 10% more money buys only 5.8% more after an inflation of 4%: 1.10 / 1.04 = 1.058
            YearlyYieldAfterInflation = ((1 + yearlyYield) / (1 + yearlyInflation)) - 1,
            Volatility = volatility,
            LargestFall = GetLargestFall(pricesOfLastYears),
            YieldForRisk = (yearlyYield - yearlyCashYield) / volatility,
            LosingPeriodShare = (double) holdingPeriodYields.Count(yield => yield < 0) / holdingPeriodYields.Count,
            WorstPeriodYearlyYield = holdingPeriodYields.Min()
        };
    }

    #region Yield
    // The average for one year: a price that rose by 21% in two years rose by 10% a year, as 1.1 * 1.1 = 1.21
    private static double GetYearlyChange(List<DailyValue> values, DateOnly endDate, int years)
    {
        double startValue = GetValue(values, endDate.AddYears(-years));
        double endValue = GetValue(values, endDate);
        return Math.Pow(endValue / startValue, 1.0 / years) - 1;
    }

    // The yearly yield for everyone who sold the fund on a day of its history, after keeping it for this many years
    private static List<double> GetHoldingPeriodYields(List<DailyValue> prices, int years)
    {
        DateOnly firstDate = prices[0].Date;
        return prices
            .Where(price => price.Date.AddYears(-years) >= firstDate)
            .Select(price => GetYearlyChange(prices, price.Date, years))
            .ToList();
    }
    #endregion

    #region Risk
    // The standard deviation of the weekly yields: how far they usually are from their average
    private static double GetVolatility(List<DailyValue> prices)
    {
        // A week begins on every day, as counting only from Monday to Monday would give another result than from Friday
        List<double> weeklyYields = prices.Skip(FundConstants.PriceDaysInWeek)
            .Zip(prices, (price, priceAWeekBefore) => (price.Value / priceAWeekBefore.Value) - 1)
            .ToList();

        double averageYield = weeklyYields.Average();
        double variance = weeklyYields.Sum(yield => Math.Pow(yield - averageYield, 2)) / (weeklyYields.Count - 1);
        double weeklyVolatility = Math.Sqrt(variance);

        // It grows with the square root of the time, as good and bad weeks partly even out
        return weeklyVolatility * Math.Sqrt(FundConstants.WeeksInYear);
    }

    private static double GetLargestFall(List<DailyValue> prices)
    {
        double highestPrice = 0;
        double largestFall = 0;
        foreach (DailyValue price in prices)
        {
            highestPrice = Math.Max(highestPrice, price.Value);
            double fall = (price.Value / highestPrice) - 1;
            largestFall = Math.Min(largestFall, fall);
        }

        return largestFall;
    }
    #endregion

    #region Helper Methods
    private static List<DailyValue> ConvertToHUF(Fund fund, FundSources sources)
    {
        if (fund.Currency == FundConstants.Currency)
        {
            return fund.Prices;
        }

        List<DailyValue> exchangeRates = sources.ExchangeRates[fund.Currency];
        return fund.Prices.ConvertAll(price => price with { Value = price.Value * GetValue(exchangeRates, price.Date) });
    }

    private static double GetValue(List<DailyValue> values, DateOnly date)
    {
        return values[GetIndex(values, date)].Value;
    }

    // Of the value on that day or, if it has none, such as on a weekend, of the last one before it
    private static int GetIndex(List<DailyValue> values, DateOnly date)
    {
        int index = values.BinarySearch(new DailyValue(date, 0), byDate);
        bool isFound = index >= 0;
        // If not, BinarySearch gives the index of the next one, marked with a ~
        return isFound ? index : ~index - 1;
    }
    #endregion
}
