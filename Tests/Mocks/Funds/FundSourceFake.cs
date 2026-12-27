using Backend.Constants;
using System.Globalization;
using System.Net;

namespace Tests.Mocks.Funds;

// Answers the fund comparison's requests in place of OTP, MNB and Eurostat, with two made-up funds a year old: the one that
// counts as cash, and one in EUR. Both rise from 1 to 1.1, while neither the euro nor the price level changes
internal sealed class FundSourceFake : HttpMessageHandler
{
    private static readonly DateOnly firstDate = new(2025, 12, 1);

    private const string FundList = /*lang=json,strict*/ $$"""
        { "funds": [
            { "isinCode": "{{FundConstants.CashFundCode}}", "name": "Cash Fund \"A\" sorozat", "fundType": "Money market", "investmentStartDate": "2025-12-01", "assetPrice": 1.1, "assetPriceCurrency": "HUF" },
            { "isinCode": "HU02", "name": "Euro Fund", "fundType": "Shares", "investmentStartDate": "2025-12-01", "assetPrice": 1.1, "assetPriceCurrency": "EUR" }
        ] }
        """;

    private const string ExchangeRates = """
        <s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/">
            <s:Body>
                <GetExchangeRatesResponse xmlns="http://www.mnb.hu/webservices/">
                    <GetExchangeRatesResult>
                        &lt;MNBExchangeRates&gt;
                            &lt;Day date="2025-12-01"&gt;
                                &lt;Rate unit="1" curr="EUR"&gt;400,5&lt;/Rate&gt;
                            &lt;/Day&gt;
                        &lt;/MNBExchangeRates&gt;
                    </GetExchangeRatesResult>
                </GetExchangeRatesResponse>
            </s:Body>
        </s:Envelope>
        """;

    // From November 2025 to November 2026
    private static readonly string inflation = $$"""
        {
            "value": { {{string.Join(", ", Enumerable.Range(0, 13).Select(month => $"\"{month}\": 101.5"))}} },
            "dimension": { "time": { "category": { "index": { {{string.Join(", ", Enumerable.Range(0, 13).Select(month => $"\"{firstDate.AddMonths(month - 1):yyyy-MM}\": {month}"))}} } } } }
        }
        """;

    // Set to have the sources fail
    public HttpStatusCode StatusCode { get; set; } = HttpStatusCode.OK;

    // Each request's address, and its body if it has one
    public List<string> Requests { get; } = [];

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        string body = request.Content is null ? "" : await request.Content.ReadAsStringAsync(cancellationToken);
        Requests.Add($"{request.RequestUri} {body}".Trim());
        return new HttpResponseMessage(StatusCode) { Content = new StringContent(GetAnswer(request.RequestUri!)) };
    }

    private static string GetAnswer(Uri address)
    {
        if (address == FundConstants.FundListAddress)
        {
            return FundList;
        }

        if (address == FundConstants.ExchangeRateAddress)
        {
            return ExchangeRates;
        }

        if (address == FundConstants.InflationAddress)
        {
            return inflation;
        }

        string fundCode = address.Segments[^1];
        return address.AbsolutePath.Contains("/fund-details/", StringComparison.Ordinal)
            ? $$"""[ { "isinCode": "{{fundCode}}", "risk": 3, "recommendedInvestmentPeriod": "3 years" } ]"""
            : $$"""{ "values": [ {{string.Join(", ", Enumerable.Range(0, 366).Select(GetPrice))}} ] }""";
    }

    private static string GetPrice(int day)
    {
        string price = (1 + (0.1 * day / 365)).ToString(CultureInfo.InvariantCulture);
        return $$"""{ "date": "{{firstDate.AddDays(day):yyyy-MM-dd}}", "value": {{price}} }""";
    }
}
