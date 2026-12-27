using Backend.Constants;
using Microsoft.Extensions.Time.Testing;
using System.Net;
using System.Text.Json;
using Tests.Common.Tools;

namespace Tests.Integration.Pipeline;

// The request of the fund comparison's page, through the real controller and FundService, with made-up sources
[Collection(MapsterGlobalSettingsCollection.Name)]
public class FundTests
{
    private const string CompareFunds = "/api/Fund/CompareFunds";

    [Fact]
    public async Task CompareFunds_Admin_GivesEachFundWithItsFigures()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = await backend.AddLoggedInAccountAsync("kecske", "Admin");

        using HttpResponseMessage response = await client.GetAsync(CompareFunds, TestContext.Current.CancellationToken);

        JsonElement comparison = await JsonResponses.ContentOfAsync(response);
        List<JsonElement> funds = comparison.GetProperty("funds").EnumerateArray().ToList();
        Assert.Equal(["Cash Fund", "Euro Fund"], funds.Select(fund => fund.GetProperty("name").GetString()));
        Assert.Equal(["A", ""], funds.Select(fund => fund.GetProperty("series").GetString()));
        Assert.Equal(("EUR", "2026-12-01", 3), (funds[1].GetProperty("currency").GetString(), funds[1].GetProperty("lastPriceDate").GetString(), funds[1].GetProperty("riskLevel").GetInt32()));
        JsonElement figures = Assert.Single(funds[1].GetProperty("figures").EnumerateArray());
        Assert.Equal((1, 0.1), (figures.GetProperty("years").GetInt32(), Math.Round(figures.GetProperty("yearlyYield").GetDouble(), 6)));
        // Both rise in the same way
        Assert.Equal(1, funds[1].GetProperty("similarities").GetProperty("1").GetProperty(FundConstants.CashFundCode).GetDouble());
        Assert.Equal((262, 1.1), (funds[1].GetProperty("relativePrices").GetArrayLength(), funds[1].GetProperty("relativePrices").EnumerateArray().Last().GetDouble()));
        Assert.Equal(Enumerable.Repeat(1.0, 262), comparison.GetProperty("relativePriceLevels").EnumerateArray().Select(level => level.GetDouble()));
        Assert.Equal((true, TimeSpan.FromDays(1)), (response.Headers.CacheControl?.Private, response.Headers.CacheControl?.MaxAge));
    }

    [Fact]
    public async Task CompareFunds_AsksForThePricesUntilTodayAndTheRatesOfTheFundsCurrencies()
    {
        FakeTimeProvider clock = new(new DateTimeOffset(2026, 12, 27, 12, 0, 0, TimeSpan.Zero));
        await using TestBackend backend = await TestBackend.StartAsync(timeProvider: clock);
        using HttpClient client = await backend.AddLoggedInAccountAsync("kecske", "Admin");

        using HttpResponseMessage response = await client.GetAsync(CompareFunds, TestContext.Current.CancellationToken);

        List<string> requests = backend.FundSources.Requests;
        Assert.Equal(2, requests.Count(request => request.EndsWith("end-date=2026-12-27", StringComparison.Ordinal)));
        string rateRequest = Assert.Single(requests, request => request.StartsWith(FundConstants.ExchangeRateAddress.AbsoluteUri, StringComparison.Ordinal));
        Assert.Contains("<endDate>2026-12-27</endDate>", rateRequest, StringComparison.Ordinal);
        Assert.Contains("<currencyNames>EUR</currencyNames>", rateRequest, StringComparison.Ordinal);
    }

    // Or the browser would show the error for a day
    [Fact]
    public async Task CompareFunds_SourceFails_GivesAnErrorTheBrowserDoesNotKeep()
    {
        await using TestBackend backend = await TestBackend.StartAsync();
        using HttpClient client = await backend.AddLoggedInAccountAsync("kecske", "Admin");
        backend.FundSources.StatusCode = HttpStatusCode.ServiceUnavailable;

        using HttpResponseMessage response = await client.GetAsync(CompareFunds, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Null(response.Headers.CacheControl);
    }
}
