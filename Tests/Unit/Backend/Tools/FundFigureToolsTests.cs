using Backend.Communication.Internal;
using Backend.Communication.Outgoing;
using Backend.Constants;
using Backend.Tools;

namespace Tests.Unit.Backend.Tools;

// Made-up prices, simple enough to know the right figures without the code
public class FundFigureToolsTests
{
    private static readonly DateOnly firstDate = new(2020, 1, 1);

    [Fact]
    public void CalculateFigures_ShortHistory_HasOnlyTheYearsItGoesBack()
    {
        List<FundFiguresData> figures = Calculate([1, 1, 1, 1]);

        Assert.Equal([1, 3], figures.Select(figure => figure.Years));
        // Whoever kept it for all three years can only have bought it on the first day
        Assert.Equal([0, null], figures.Select(figure => figure.LosingPeriodShare));
        Assert.Equal([0, null], figures.Select(figure => figure.WorstPeriodYearlyYield));
    }

    // A price of 1 that grew by 10% each year until 1 January 2023, and what else grew by as much. In the last case, December
    // isn't published yet
    [Theory]
    [InlineData(1, 48, 0.1)]
    [InlineData(1.1, 48, 0)]
    [InlineData(1.1, 47, 0)]
    public void CalculateFigures_YieldAfterInflation_TakesTheInflationOff(double yearlyInflation, int monthCount, double expected)
    {
        FundFiguresData figures = Calculate([1, 1.1, 1.21, 1.331], priceLevels: EachMonth(yearlyInflation, monthCount))
            .Single(figure => figure.Years == 3);

        Assert.Equal(0.1, figures.YearlyYield, 10);
        Assert.Equal(expected, figures.YearlyYieldAfterInflation, 10);
    }

    [Fact]
    public void CalculateFigures_FundInAnotherCurrency_CountsItsWorthInHUF()
    {
        // It grew by 10%, but the euro lost a fifth
        FundFiguresData figures = Assert.Single(Calculate([1, 1.1], "EUR"));

        Assert.Equal((1.1 * 0.8) - 1, figures.YearlyYield, 10);
    }

    [Fact]
    public void CalculateFigures_SeveralFalls_FindsTheLargestOfTheLastYears()
    {
        // Half of its price in the year before, then a fifth from 2.5 to 2
        List<DailyValue> prices = [.. PricesOfYears(4, 2), .. EachDay(new DateOnly(2021, 6, 1), 2.5, 2.25, 2.4, 2, 2.2), new(new DateOnly(2022, 1, 1), 3)];

        FundFiguresData figures = Assert.Single(Calculate(prices));

        Assert.Equal(-0.2, figures.LargestFall, 10);
    }

    // Every weekly yield is 10% or -10%, about 180 times each
    [Fact]
    public void CalculateFigures_Volatility_IsHowMuchTheWeeklyYieldsDiffer()
    {
        List<DailyValue> prices = PricesWithWeeklyYields(0.1, -0.1);

        FundFiguresData figures = Assert.Single(Calculate(prices, cash: EachYear(1, 1.05)));

        Assert.Equal(0.1 * Math.Sqrt(52), figures.Volatility, 2);
        Assert.Equal((figures.YearlyYield - 0.05) / figures.Volatility, figures.YieldForRisk, 10);
    }

    // It doubled in the first year, lost half in the second and a quarter in the third, and doubled again on the last day
    [Fact]
    public void CalculateFigures_HoldingPeriods_CountsTheWholeHistory()
    {
        FundFiguresData figures = Calculate([1, 2, 1, 0.75, 1.5]).Single(figure => figure.Years == 1);

        Assert.Equal(1, figures.YearlyYield, 10);
        // One period ends on each of the 3 * 365 days, and one on the last day
        Assert.Equal(2 * 365 / 1096.0, figures.LosingPeriodShare!.Value, 10);
        Assert.Equal(-0.5, figures.WorstPeriodYearlyYield!.Value, 10);
    }

    // 1 January 2021 was a Friday. The euro was at 400 HUF until then, and at 320 from that day on
    [Fact]
    public void GetRelativePrices_FundInAnotherCurrency_GivesItsWorthInHUFOnWeekdays()
    {
        Fund fund = CreateFund("HU01", "EUR", EachDay(new DateOnly(2020, 12, 31), 2, 3, 100, 100, 4));
        FundSources sources = new() { Funds = [fund], ExchangeRates = new Dictionary<string, List<DailyValue>> { ["EUR"] = EachYear(400, 320) }, PriceLevels = [] };

        List<double> prices = FundFigureTools.GetRelativePrices(fund, sources);

        Assert.Equal([1, 1.2, 1.6], prices);
    }

    // The second fund costs twice as much, but has no prices for the last month. The third falls when the others rise, and the
    // last one is a few days too young for three years
    [Fact]
    public void CalculateSimilarities_ComparesHowTheFundsMoveIfTheyAreOldEnough()
    {
        Fund fund = CreateWavingFund("HU01", 4, wave => wave);
        List<Fund> funds = [fund, CreateWavingFund("HU02", 4, wave => 2 * wave, missingDays: 30), CreateWavingFund("HU03", 4, wave => 1 / wave), CreateWavingFund("HU04", 3, wave => wave)];
        funds[3].Prices.RemoveRange(0, 3);
        FundSources sources = new() { Funds = funds, ExchangeRates = [], PriceLevels = [] };

        Dictionary<int, Dictionary<string, double>> similarities = FundFigureTools.CalculateSimilarities(fund, sources, FundFigureTools.GetWeeklyYields(sources));

        Assert.Equal(new Dictionary<string, double> { ["HU01"] = 1, ["HU02"] = 1, ["HU03"] = -1, ["HU04"] = 1 }, similarities[1]);
        Assert.Equal(new Dictionary<string, double> { ["HU01"] = 1, ["HU02"] = 1, ["HU03"] = -1 }, similarities[3]);
        Assert.Empty(similarities[5]);
    }

    // Its price goes up and down by a tenth, on the same days for each, until four years after the first day
    private static Fund CreateWavingFund(string fundCode, int years, Func<double, double> getPrice, int missingDays = 0)
    {
        DateOnly lastDate = firstDate.AddYears(4);
        List<DailyValue> prices = Enumerable.Range(lastDate.AddYears(-years).DayNumber, (years * 365) - missingDays)
            .Select(day => new DailyValue(DateOnly.FromDayNumber(day), getPrice(1 + (0.1 * Math.Sin(day / 10.0)))))
            .ToList();
        return CreateFund(fundCode, FundConstants.Currency, prices);
    }

    private static List<FundFiguresData> Calculate(double[] yearlyPrices, string currency = FundConstants.Currency, List<DailyValue>? priceLevels = null)
    {
        return Calculate(PricesOfYears(yearlyPrices), currency, priceLevels);
    }

    // Without other values, cash made nothing and there was no inflation. The euro fell from 400 to 320 in the first year
    private static List<FundFiguresData> Calculate(
        List<DailyValue> prices, string currency = FundConstants.Currency, List<DailyValue>? priceLevels = null, List<DailyValue>? cash = null)
    {
        Fund fund = CreateFund("HU01", currency, prices);
        return FundFigureTools.CalculateFigures(fund, new FundSources
        {
            Funds = [fund, CreateFund(FundConstants.CashFundCode, FundConstants.Currency, cash ?? EachYear(1))],
            ExchangeRates = new Dictionary<string, List<DailyValue>> { ["EUR"] = EachYear(400, 320) },
            PriceLevels = priceLevels ?? EachMonth(1, 48)
        });
    }

    private static Fund CreateFund(string fundCode, string currency, List<DailyValue> prices)
    {
        return new Fund { FundCode = fundCode, Name = "Good Fund", Series = "A", Type = "Bonds", Currency = currency, StartDate = firstDate, Prices = prices };
    }

    // A price on every day, which only changes on the first day of each year, and ends on the last one's
    private static List<DailyValue> PricesOfYears(params double[] prices)
    {
        int days = firstDate.AddYears(prices.Length - 1).DayNumber - firstDate.DayNumber;
        return EachDay(firstDate, Enumerable.Range(0, days + 1).Select(day => prices[firstDate.AddDays(day).Year - firstDate.Year]).ToArray());
    }

    private static List<DailyValue> EachYear(params double[] values)
    {
        return values.Select((value, index) => new DailyValue(firstDate.AddYears(index), value)).ToList();
    }

    // The price level at the end of each month from January 2019 on, with the same inflation every year
    private static List<DailyValue> EachMonth(double yearlyInflation, int monthCount)
    {
        return Enumerable.Range(0, monthCount)
            .Select(month => new DailyValue(new DateOnly(2019, 1, 1).AddMonths(month + 1).AddDays(-1), Math.Pow(yearlyInflation, month / 12.0)))
            .ToList();
    }

    private static List<DailyValue> EachDay(DateOnly from, params double[] values)
    {
        return values.Select((value, index) => new DailyValue(from.AddDays(index), value)).ToList();
    }

    // A year with a price on each day, where a week's five prices are the last week's, changed by the one yield or the other
    private static List<DailyValue> PricesWithWeeklyYields(double first, double second)
    {
        double[] prices = new double[367];
        for (int day = 0; day < prices.Length; day++)
        {
            prices[day] = day < 5 ? 1 : prices[day - 5] * (1 + (day / 5 % 2 == 1 ? first : second));
        }

        return EachDay(firstDate, prices);
    }
}
