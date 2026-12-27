using Backend.ApiServices;
using Backend.Communication.Internal;
using DatabaseORM.Constants;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Time.Testing;
using Tests.Mocks.Funds;

namespace Tests.Unit.Backend.ApiServices;

public sealed class FundServiceTests : IDisposable
{
    private readonly FundSourceFake sources = new();
    private readonly HttpClient httpClient;
    private readonly FundService service;

    public FundServiceTests()
    {
        // Production, as in development it waits between the funds
        IConfiguration configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { [ConfigurationKeys.Environment] = EnvironmentConstants.Production })
            .Build();
        httpClient = new HttpClient(sources);
        service = new FundService(httpClient, configuration, new FakeTimeProvider(new DateTimeOffset(2026, 12, 27, 12, 0, 0, TimeSpan.Zero)));
    }

    public void Dispose()
    {
        httpClient.Dispose();
    }

    [Fact]
    public async Task ReadSourcesAsync_ReadsEachFundWithItsPricesAndDetailsUntilToday()
    {
        FundSources read = await service.ReadSourcesAsync(TestContext.Current.CancellationToken);

        Assert.Equal(["Forint Fund", "Euro Fund"], read.Funds.Select(fund => fund.Name));
        Assert.All(read.Funds, fund => Assert.Equal((2, 3), (fund.Prices.Count, fund.RiskLevel)));
        Assert.Equal(400.5, Assert.Single(read.ExchangeRates["EUR"]).Value);
        Assert.Equal(101.5, Assert.Single(read.Inflation).Value);
        Assert.Equal(2, sources.Requests.Count(request => request.EndsWith("end-date=2026-12-27", StringComparison.Ordinal)));
    }

    [Fact]
    public async Task ReadSourcesAsync_AsksForTheRatesOfTheFundsCurrenciesOnly()
    {
        _ = await service.ReadSourcesAsync(TestContext.Current.CancellationToken);

        string request = Assert.Single(sources.Requests, request => request.Contains("GetExchangeRates", StringComparison.Ordinal));
        Assert.Contains("<endDate>2026-12-27</endDate>", request, StringComparison.Ordinal);
        Assert.Contains("<currencyNames>EUR</currencyNames>", request, StringComparison.Ordinal);
    }
}
