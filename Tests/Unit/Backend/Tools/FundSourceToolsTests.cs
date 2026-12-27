using Backend.Communication.Internal;
using Backend.Constants;
using Backend.Tools;

namespace Tests.Unit.Backend.Tools;

// The answers are shaped as the sources send them, with only the fields read here. The funds and figures are made up, as
// OTP's may not be published
public class FundSourceToolsTests
{
    #region ReadFunds
    [Fact]
    public void ReadFunds_SeriesWithALetter_SplitsItOffTheName()
    {
        Fund fund = Assert.Single(FundSourceTools.ReadFunds(FundList(Series("HU01", "Good Fund", "A", "2020-05-06"))));

        Assert.Equal(("HU01", "Good Fund", "A"), (fund.FundCode, fund.Name, fund.Series));
        Assert.Equal(("Bonds", "HUF", new DateOnly(2020, 5, 6)), (fund.Type, fund.Currency, fund.StartDate));
    }

    [Fact]
    public void ReadFunds_FundWithOneSeries_HasNoLetter()
    {
        string series = Series("HU01", "Good Fund", "A", "2020-05-06").Replace(" \\\"A\\\" sorozat", "", StringComparison.Ordinal);

        Fund fund = Assert.Single(FundSourceTools.ReadFunds(FundList(series)));

        Assert.Equal(("Good Fund", ""), (fund.Name, fund.Series));
    }

    // Each has the series to pick first in the list of its dates and currencies
    [Theory]
    [InlineData("the oldest, also if it isn't in HUF", "C 2005-01-01 EUR", "A 2022-01-01 HUF")]
    [InlineData("the one in HUF of two equally old ones", "B 2020-01-01 HUF", "A 2020-01-01 EUR")]
    [InlineData("the first letter otherwise", "A 2020-01-01 HUF", "B 2020-01-01 HUF")]
    [InlineData("never the institutional one", "A 2020-01-01 HUF", "I 2005-01-01 HUF")]
    public void ReadFunds_FundWithSeveralSeries_PicksOne(string picked, string expected, string other)
    {
        IEnumerable<string> series = new[] { other, expected }
            .Select(text => text.Split(' '))
            .Select(parts => Series(parts[0], "Good Fund", parts[0], parts[1], parts[2]));

        Fund fund = Assert.Single(FundSourceTools.ReadFunds(FundList([.. series])));

        Assert.True(fund.Series == expected[..1], $"It should be {picked}, but is {fund.Series}.");
    }

    [Fact]
    public void ReadFunds_SeriesWithoutAPriceYet_LeavesItOut()
    {
        const string New = /*lang=json*/ """{ "isinCode": "HU01", "name": "New Fund \"A\" sorozat", "assetPrice": null, "assetPriceCurrency": null }""";

        Assert.Empty(FundSourceTools.ReadFunds(FundList(New)));
    }

    [Fact]
    public void ReadFunds_FundThatWasSplit_LeavesItOut()
    {
        string series = Series("HU01", FundConstants.LeftOutFundNames[0], "B", "2020-01-01");

        Assert.Empty(FundSourceTools.ReadFunds(FundList(series)));
    }
    #endregion

    [Fact]
    public void GetRunningFunds_FundWithoutANewPriceForWeeks_LeavesItOut()
    {
        List<Fund> funds = FundSourceTools.ReadFunds(FundList(Series("HU01", "Good Fund", "A", "2020-01-01"), Series("HU02", "Late Fund", "A", "2020-01-01"), Series("HU03", "Ended Fund", "A", "2020-01-01")));
        funds[0].Prices = [new DailyValue(new DateOnly(2026, 12, 23), 1)];
        funds[1].Prices = [new DailyValue(new DateOnly(2026, 12, 9), 1)];
        funds[2].Prices = [new DailyValue(new DateOnly(2026, 12, 8), 1)];

        Assert.Equal(["HU01", "HU02"], FundSourceTools.GetRunningFunds(funds).Select(fund => fund.FundCode));
    }

    [Fact]
    public void ReadPrices_DayThatComesTwice_ReadsItOnce()
    {
        List<DailyValue> prices = FundSourceTools.ReadPrices(/*lang=json,strict*/ """
            { "currency": "HUF", "values": [ { "date": "2026-12-01", "value": 1.25 }, { "date": "2026-12-01", "value": 1.25 }, { "date": "2026-12-02", "value": 1.5 } ] }
            """);

        Assert.Equal([new DailyValue(new DateOnly(2026, 12, 1), 1.25), new DailyValue(new DateOnly(2026, 12, 2), 1.5)], prices);
    }

    [Fact]
    public void ReadDetails_FundWithSeveralSeries_ReadsItsOwn()
    {
        Fund fund = Assert.Single(FundSourceTools.ReadFunds(FundList(Series("HU02", "Good Fund", "B", "2020-01-01"))));

        FundSourceTools.ReadDetails(fund, /*lang=json,strict*/ """
            [ { "isinCode": "HU01", "risk": 2, "recommendedInvestmentPeriod": "1 year" }, { "isinCode": "HU02", "risk": 4, "recommendedInvestmentPeriod": "5 years" } ]
            """);

        Assert.Equal((4, "5 years"), (fund.RiskLevel, fund.HoldingTime));
    }

    // MNB sends the newest first, with decimal commas, and some currencies by the hundred
    [Fact]
    public void ReadExchangeRates_SeveralCurrencies_ReadsEachFromItsOldestDayOnForOneUnit()
    {
        Dictionary<string, List<DailyValue>> rates = FundSourceTools.ReadExchangeRates("""
            <s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/">
                <s:Body>
                    <GetExchangeRatesResponse xmlns="http://www.mnb.hu/webservices/">
                        <GetExchangeRatesResult>
                            &lt;MNBExchangeRates&gt;
                                &lt;Day date="2026-12-02"&gt;
                                    &lt;Rate unit="1" curr="EUR"&gt;366,98&lt;/Rate&gt;
                                    &lt;Rate unit="100" curr="JPY"&gt;220,5&lt;/Rate&gt;
                                &lt;/Day&gt;
                                &lt;Day date="2026-12-01"&gt;
                                    &lt;Rate unit="1" curr="EUR"&gt;365,5&lt;/Rate&gt;
                                &lt;/Day&gt;
                            &lt;/MNBExchangeRates&gt;
                        </GetExchangeRatesResult>
                    </GetExchangeRatesResponse>
                </s:Body>
            </s:Envelope>
            """);

        Assert.Equal([new DailyValue(new DateOnly(2026, 12, 1), 365.5), new DailyValue(new DateOnly(2026, 12, 2), 366.98)], rates["EUR"]);
        Assert.Equal(2.205, Assert.Single(rates["JPY"]).Value, 6);
    }

    [Fact]
    public void ReadPriceLevels_EachMonth_CountsFromItsLastDay()
    {
        List<DailyValue> levels = FundSourceTools.ReadPriceLevels(/*lang=json,strict*/ """
            { "value": { "0": 101.5, "1": 102 }, "dimension": { "time": { "category": { "index": { "2026-01": 0, "2026-02": 1 } } } } }
            """);

        Assert.Equal([new DailyValue(new DateOnly(2026, 1, 31), 101.5), new DailyValue(new DateOnly(2026, 2, 28), 102)], levels);
    }

    private static string FundList(params string[] series)
    {
        return $$"""{ "fundTypes": [ "Bonds" ], "funds": [ {{string.Join(", ", series)}} ] }""";
    }

    private static string Series(string fundCode, string fundName, string letter, string startDate, string currency = "HUF")
    {
        return $$"""
            { "isinCode": "{{fundCode}}", "name": "{{fundName}} \"{{letter}}\" sorozat", "fundType": "Bonds", "investmentStartDate": "{{startDate}}", "assetPrice": 1.5, "assetPriceCurrency": "{{currency}}" }
            """;
    }
}
