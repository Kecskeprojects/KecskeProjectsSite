using Backend.Communication.Internal;
using Backend.Constants;
using System.Globalization;
using System.Net.Mime;
using System.Text;
using System.Text.Json;
using System.Xml.Linq;

namespace Backend.Tools;

// The requests to the sources of the fund comparison, and the reading of their answers
public static class FundSourceTools
{
    #region Funds, prices and details (OTP)
    public static Uri GetPriceAddress(string fundCode, DateOnly today)
    {
        return new Uri($"{FundConstants.OtpAddress}/yield-graph/data/{fundCode}?type=ASSET_PRICE&start-date={FundConstants.FirstDate}&end-date={today:yyyy-MM-dd}");
    }

    public static Uri GetDetailAddress(string fundCode)
    {
        return new Uri($"{FundConstants.OtpAddress}/fund-details/{fundCode}");
    }

    // One series of each fund: the one with the longest history, and of equally old ones the one in HUF
    public static List<Fund> ReadFunds(string fundListJson)
    {
        return JsonElement.Parse(fundListJson).GetProperty("funds").EnumerateArray()
            // A new series has no price for its first weeks
            .Where(series => series.GetProperty("assetPrice").ValueKind != JsonValueKind.Null)
            .Select(ReadFund)
            .Where(series => series.Series != FundConstants.InstitutionalSeries && !FundConstants.LeftOutFundNames.Contains(series.Name))
            .GroupBy(series => series.Name)
            .Select(fund => fund
                .OrderBy(series => series.StartDate)
                .ThenByDescending(series => series.Currency == FundConstants.Currency)
                .ThenBy(series => series.Series, StringComparer.Ordinal)
                .First())
            .ToList();
    }

    public static List<DailyValue> ReadPrices(string pricesJson)
    {
        return JsonElement.Parse(pricesJson).GetProperty("values").EnumerateArray()
            .Select(price => new DailyValue(ReadDate(price.GetProperty("date").GetString()!), price.GetProperty("value").GetDouble()))
            // OTP sends a few days twice
            .DistinctBy(price => price.Date)
            .ToList();
    }

    public static List<Fund> GetRunningFunds(List<Fund> funds)
    {
        DateOnly newestPriceDate = funds.Max(fund => fund.Prices[^1].Date);
        return funds.FindAll(fund => fund.Prices[^1].Date >= newestPriceDate.AddDays(-FundConstants.MaxDaysWithoutPrice));
    }

    public static void ReadDetails(Fund fund, string detailsJson)
    {
        JsonElement details = JsonElement.Parse(detailsJson).EnumerateArray()
            .First(series => series.GetProperty("isinCode").GetString() == fund.FundCode);
        fund.RiskLevel = details.GetProperty("risk").GetInt32();
        fund.HoldingTime = details.GetProperty("recommendedInvestmentPeriod").GetString()!;
    }

    private static Fund ReadFund(JsonElement series)
    {
        // 'OTP Maxima Kötvény Alap "A" sorozat', or without the end
        string[] nameParts = series.GetProperty("name").GetString()!.Split('"');
        return new Fund
        {
            FundCode = series.GetProperty("isinCode").GetString()!,
            Name = nameParts[0].Trim(),
            Series = nameParts.ElementAtOrDefault(1) ?? "",
            Type = series.GetProperty("fundType").GetString()!,
            Currency = series.GetProperty("assetPriceCurrency").GetString()!,
            StartDate = ReadDate(series.GetProperty("investmentStartDate").GetString()!)
        };
    }
    #endregion

    #region Exchange rates (MNB)
    public static StringContent CreateExchangeRateRequest(IEnumerable<string> currencies, DateOnly today)
    {
        string body = $"""
            <s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/">
                <s:Body>
                    <GetExchangeRates xmlns="http://www.mnb.hu/webservices/">
                        <startDate>{FundConstants.FirstDate}</startDate>
                        <endDate>{today:yyyy-MM-dd}</endDate>
                        <currencyNames>{string.Join(',', currencies)}</currencyNames>
                    </GetExchangeRates>
                </s:Body>
            </s:Envelope>
            """;
        StringContent request = new(body, Encoding.UTF8, MediaTypeNames.Text.Xml);
        request.Headers.Add("SOAPAction", FundConstants.ExchangeRateAction);
        return request;
    }

    public static Dictionary<string, List<DailyValue>> ReadExchangeRates(string soapAnswer)
    {
        // The answer holds the rates as text, which is XML of its own, the newest first
        return XDocument.Parse(XDocument.Parse(soapAnswer).Root!.Value).Descendants("Rate")
            .GroupBy(rate => rate.Attribute("curr")!.Value)
            .ToDictionary(currency => currency.Key, currency => currency.Select(ReadExchangeRate).OrderBy(rate => rate.Date).ToList());
    }

    // <Day date="2026-12-23"><Rate unit="1" curr="EUR">366,98</Rate></Day>
    private static DailyValue ReadExchangeRate(XElement rate)
    {
        double value = double.Parse(rate.Value.Replace(',', '.'), CultureInfo.InvariantCulture);
        return new DailyValue(ReadDate(rate.Parent!.Attribute("date")!.Value), value / (double) rate.Attribute("unit")!);
    }
    #endregion

    #region Inflation (Eurostat)
    // Each month's level counts from its last day
    public static List<DailyValue> ReadPriceLevels(string priceLevelsJson)
    {
        JsonElement answer = JsonElement.Parse(priceLevelsJson);
        JsonElement levels = answer.GetProperty("value");
        // The months as { "1996-01": 0, ... }, and the levels by these numbers
        return answer.GetProperty("dimension").GetProperty("time").GetProperty("category").GetProperty("index").EnumerateObject()
            .Select(month => new DailyValue(
                ReadDate($"{month.Name}-01").AddMonths(1).AddDays(-1),
                levels.GetProperty(month.Value.GetRawText()).GetDouble()))
            .ToList();
    }
    #endregion

    #region Helper Methods
    private static DateOnly ReadDate(string date)
    {
        return DateOnly.ParseExact(date, "yyyy-MM-dd", CultureInfo.InvariantCulture);
    }
    #endregion
}
