using Backend.Communication.Internal;
using Backend.Communication.Outgoing;
using Backend.Constants;

namespace Backend.Tools;

// Calculates how the funds did, with every price in HUF
public static class FundFigureTools
{
    private static readonly Comparer<DailyValue> byDate = Comparer<DailyValue>.Create((a, b) => a.Date.CompareTo(b.Date));

    // The figures for each number of years, as far as the fund's history goes
    public static List<FundFiguresData> CalculateFigures(Fund fund, FundSources sources)
    {
        List<DailyValue> prices = ConvertToHUF(fund, sources);
        return FundConstants.YearsToCompare
            .Where(years => IsOldEnough(fund, years))
            .Select(years => CalculateFiguresOfYears(prices, years, sources, hasEnoughPeriods: IsOldEnough(fund, years + 1)))
            .ToList();
    }

    private static FundFiguresData CalculateFiguresOfYears(List<DailyValue> prices, int years, FundSources sources, bool hasEnoughPeriods)
    {
        DateOnly endDate = prices[^1].Date;
        DateOnly startDate = endDate.AddYears(-years);
        List<DailyValue> pricesOfLastYears = prices[GetIndex(prices, startDate)..];
        List<DailyValue> cashFundPrices = sources.Funds.First(fund => fund.FundCode == FundConstants.CashFundCode).Prices;

        double yearlyYield = GetYearlyChange(prices, endDate, years);
        double yearlyInflation = GetYearlyInflation(sources.PriceLevels, endDate, years);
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
            LosingPeriodShare = hasEnoughPeriods ? (double) holdingPeriodYields.Count(yield => yield < 0) / holdingPeriodYields.Count : null,
            WorstPeriodYearlyYield = hasEnoughPeriods ? holdingPeriodYields.Min() : null
        };
    }

    #region Yield
    private static double GetYearlyChange(List<DailyValue> prices, DateOnly endDate, int years)
    {
        return GetYearlyAverage(GetValue(prices, endDate.AddYears(-years)), GetValue(prices, endDate), years);
    }

    // Eurostat publishes a month in the middle of the next one. Until then the years end, and also begin, a month earlier
    private static double GetYearlyInflation(List<DailyValue> priceLevels, DateOnly endDate, int years)
    {
        int lastMonth = GetIndex(priceLevels, endDate);
        int firstMonth = lastMonth - (years * FundConstants.MonthsInYear);
        return GetYearlyAverage(priceLevels[firstMonth].Value, priceLevels[lastMonth].Value, years);
    }

    // A price that rose by 21% in two years rose by 10% a year, as 1.1 * 1.1 = 1.21
    private static double GetYearlyAverage(double startValue, double endValue, int years)
    {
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
    // The standard deviation of the weekly yields: how far they usually are from their average, scaled up to a year
    private static double GetVolatility(List<DailyValue> prices)
    {
        // A week is five days with a price, and one begins on each of them: only from Monday to Monday gives another result than from Friday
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

    #region Prices
    // The price on each weekday of the last ten years, as a multiple of the first one: 1.1 after it rose by 10%
    public static List<double> GetRelativePrices(Fund fund, FundSources sources)
    {
        return GetMultiplesOnWeekdays(ConvertToHUF(fund, sources), sources);
    }

    // The same for Hungary's price level, which only changes at the end of each month
    public static List<double> GetRelativePriceLevels(FundSources sources)
    {
        return GetMultiplesOnWeekdays(sources.PriceLevels, sources);
    }

    private static List<double> GetMultiplesOnWeekdays(List<DailyValue> values, FundSources sources)
    {
        List<double> valuesOnWeekdays = GetWeekdays(sources)
            .Where(date => date >= values[0].Date)
            .Select(date => GetValue(values, date))
            .ToList();

        return valuesOnWeekdays.ConvertAll(value => Math.Round(value / valuesOnWeekdays[0], 4));
    }

    // The weekdays of the last ten years, until the last day any fund has a price for
    private static List<DateOnly> GetWeekdays(FundSources sources)
    {
        DateOnly endDate = sources.Funds.Max(fund => fund.Prices[^1].Date);
        DateOnly startDate = endDate.AddYears(-FundConstants.YearsToCompare.Max());
        return Enumerable.Range(startDate.DayNumber, endDate.DayNumber - startDate.DayNumber + 1)
            .Select(DateOnly.FromDayNumber)
            .Where(date => date.DayOfWeek is not (DayOfWeek.Saturday or DayOfWeek.Sunday))
            .ToList();
    }
    #endregion

    #region Similarity
    // Each fund's yield in the seven days before every weekday, by the fund's code: null before its first week and after its last price
    public static Dictionary<string, List<double?>> GetWeeklyYields(FundSources sources)
    {
        List<DateOnly> weekdays = GetWeekdays(sources);
        return sources.Funds.ToDictionary(fund => fund.FundCode, fund => GetYieldsBefore(weekdays, ConvertToHUF(fund, sources)));
    }

    private static List<double?> GetYieldsBefore(List<DateOnly> weekdays, List<DailyValue> prices)
    {
        DateOnly firstDate = prices[0].Date.AddDays(7);
        DateOnly lastDate = prices[^1].Date;
        return weekdays.ConvertAll<double?>(date => date >= firstDate && date <= lastDate
            ? (GetValue(prices, date) / GetValue(prices, date.AddDays(-7))) - 1
            : null);
    }

    // How similarly the fund moves to each other one that is old enough: by the number of years, and in each by the other's code
    public static Dictionary<int, Dictionary<string, double>> CalculateSimilarities(Fund fund, FundSources sources, Dictionary<string, List<double?>> weeklyYields)
    {
        return FundConstants.YearsToCompare.ToDictionary(
            years => years,
            years => IsOldEnough(fund, years) ? CalculateSimilaritiesOfYears(fund, sources, weeklyYields, years) : []);
    }

    private static Dictionary<string, double> CalculateSimilaritiesOfYears(Fund fund, FundSources sources, Dictionary<string, List<double?>> weeklyYields, int years)
    {
        // Without the first week, as its yields would need the prices of the week before
        int yieldCount = ((years * FundConstants.WeeksInYear) - 1) * FundConstants.PriceDaysInWeek;
        List<double?> ownYields = weeklyYields[fund.FundCode][^yieldCount..];
        return sources.Funds
            .Where(other => IsOldEnough(other, years))
            .ToDictionary(other => other.FundCode, other => GetCorrelation(ownYields, weeklyYields[other.FundCode][^yieldCount..]));
    }

    // 1 if their yields always go up and down together, 0 if one says nothing about the other, and -1 if they always go opposite ways
    private static double GetCorrelation(List<double?> yields, List<double?> otherYields)
    {
        // Only the days both have a yield for, as the last price of one may be older
        List<(double Own, double Other)> pairs = yields.Zip(otherYields)
            .Where(pair => pair.First.HasValue && pair.Second.HasValue)
            .Select(pair => (pair.First!.Value, pair.Second!.Value))
            .ToList();
        double average = pairs.Average(pair => pair.Own);
        double otherAverage = pairs.Average(pair => pair.Other);

        // A week adds to it if both did better than on average, or both worse, and takes from it if only one did
        double sharedVariation = pairs.Sum(pair => (pair.Own - average) * (pair.Other - otherAverage));
        double variation = pairs.Sum(pair => Math.Pow(pair.Own - average, 2));
        double otherVariation = pairs.Sum(pair => Math.Pow(pair.Other - otherAverage, 2));

        return Math.Round(sharedVariation / Math.Sqrt(variation * otherVariation), 2);
    }
    #endregion

    #region Helper Methods
    private static bool IsOldEnough(Fund fund, int years)
    {
        return fund.Prices[^1].Date.AddYears(-years) >= fund.Prices[0].Date;
    }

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

    // The index of the value on that day or, if it has none, such as a Sunday, of the last one before it
    private static int GetIndex(List<DailyValue> values, DateOnly date)
    {
        int index = values.BinarySearch(new DailyValue(date, 0), byDate);
        bool isFound = index >= 0;
        // If not, BinarySearch gives the index of the next one, marked with a ~
        return isFound ? index : ~index - 1;
    }
    #endregion
}
