using Backend.Constants;
using System.Net;

namespace Tests.Mocks.Funds;

// Answers the fund comparison's requests in place of OTP, MNB and Eurostat, with made-up funds: one in HUF and one in EUR
internal sealed class FundSourceFake : HttpMessageHandler
{
    private const string FundList = /*lang=json,strict*/ """
        { "funds": [
            { "isinCode": "HU01", "name": "Forint Fund \"A\" sorozat", "fundType": "Bonds", "investmentStartDate": "2020-01-01", "assetPrice": 2.5, "assetPriceCurrency": "HUF" },
            { "isinCode": "HU02", "name": "Euro Fund", "fundType": "Shares", "investmentStartDate": "2021-01-01", "assetPrice": 1.5, "assetPriceCurrency": "EUR" }
        ] }
        """;

    private const string ExchangeRates = """
        <s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/">
            <s:Body>
                <GetExchangeRatesResponse xmlns="http://www.mnb.hu/webservices/">
                    <GetExchangeRatesResult>
                        &lt;MNBExchangeRates&gt;
                            &lt;Day date="2026-12-01"&gt;
                                &lt;Rate unit="1" curr="EUR"&gt;400,5&lt;/Rate&gt;
                            &lt;/Day&gt;
                        &lt;/MNBExchangeRates&gt;
                    </GetExchangeRatesResult>
                </GetExchangeRatesResponse>
            </s:Body>
        </s:Envelope>
        """;

    private const string Inflation = /*lang=json,strict*/ """
        { "value": { "0": 101.5 }, "dimension": { "time": { "category": { "index": { "2026-11": 0 } } } } }
        """;

    // Each request's address, and its body if it has one
    public List<string> Requests { get; } = [];

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        string body = request.Content is null ? "" : await request.Content.ReadAsStringAsync(cancellationToken);
        Requests.Add($"{request.RequestUri} {body}".Trim());
        return new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(GetAnswer(request.RequestUri!)) };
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
            return Inflation;
        }

        string fundCode = address.Segments[^1];
        return address.AbsolutePath.Contains("/fund-details/", StringComparison.Ordinal)
            ? $$"""[ { "isinCode": "{{fundCode}}", "risk": 3, "recommendedInvestmentPeriod": "3 years" } ]"""
            : /*lang=json,strict*/ """{ "values": [ { "date": "2026-12-01", "value": 1.4 }, { "date": "2026-12-02", "value": 1.5 } ] }""";
    }
}
