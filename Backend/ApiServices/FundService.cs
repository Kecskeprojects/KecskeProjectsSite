using Backend.Communication.Internal;
using Backend.Communication.Outgoing;
using Backend.Constants;
using Backend.Tools;
using DatabaseORM.Tools.Extensions;

namespace Backend.ApiServices;

// Compares OTP's investment funds. Nothing is stored: each time it reads everything from the sources
public class FundService(HttpClient httpClient, IConfiguration configuration, TimeProvider timeProvider)
{
    public async Task<FundComparisonData> CompareFundsAsync(CancellationToken cancellationToken)
    {
        FundSources sources = await ReadSourcesAsync(cancellationToken);
        Dictionary<string, List<double?>> weeklyYields = FundFigureTools.GetWeeklyYields(sources);

        List<FundData> funds = sources.Funds.ConvertAll(fund => new FundData
        {
            FundCode = fund.FundCode,
            Name = fund.Name,
            Series = fund.Series,
            Type = fund.Type,
            Currency = fund.Currency,
            StartDate = fund.StartDate,
            LastPriceDate = fund.Prices[^1].Date,
            RiskLevel = fund.RiskLevel,
            HoldingTime = fund.HoldingTime,
            Figures = FundFigureTools.CalculateFigures(fund, sources),
            Similarities = FundFigureTools.CalculateSimilarities(fund, sources, weeklyYields),
            RelativePrices = FundFigureTools.GetRelativePrices(fund, sources)
        });

        return new FundComparisonData { Funds = funds, RelativePriceLevels = FundFigureTools.GetRelativePriceLevels(sources) };
    }

    private async Task<FundSources> ReadSourcesAsync(CancellationToken cancellationToken)
    {
        DateOnly today = DateOnly.FromDateTime(timeProvider.GetUtcNow().UtcDateTime);
        List<Fund> funds = FundSourceTools.ReadFunds(await httpClient.GetStringAsync(FundConstants.FundListAddress, cancellationToken));
        IEnumerable<string> currencies = funds.Select(fund => fund.Currency).Where(currency => currency != FundConstants.Currency).Distinct();

        Task<string> exchangeRates = GetExchangeRatesAsync(currencies, today, cancellationToken);
        Task<string> priceLevels = httpClient.GetStringAsync(FundConstants.InflationAddress, cancellationToken);
        await Task.WhenAll(exchangeRates, priceLevels, ReadPricesAndDetailsAsync(funds, today, cancellationToken));

        return new FundSources
        {
            Funds = FundSourceTools.GetRunningFunds(funds),
            ExchangeRates = FundSourceTools.ReadExchangeRates(await exchangeRates),
            PriceLevels = FundSourceTools.ReadPriceLevels(await priceLevels)
        };
    }

    // One fund after the other, to go easy on OTP's server
    private async Task ReadPricesAndDetailsAsync(List<Fund> funds, DateOnly today, CancellationToken cancellationToken)
    {
        foreach (Fund fund in funds)
        {
            Task<string> prices = httpClient.GetStringAsync(FundSourceTools.GetPriceAddress(fund.FundCode, today), cancellationToken);
            Task<string> details = httpClient.GetStringAsync(FundSourceTools.GetDetailAddress(fund.FundCode), cancellationToken);
            fund.Prices = FundSourceTools.ReadPrices(await prices);
            FundSourceTools.ReadDetails(fund, await details);

            if (!configuration.IsProduction())
            {
                int waitInMs = Random.Shared.Next(FundConstants.MinWaitInMs, FundConstants.MaxWaitInMs + 1);
                await Task.Delay(TimeSpan.FromMilliseconds(waitInMs), timeProvider, cancellationToken);
            }
        }
    }

    private async Task<string> GetExchangeRatesAsync(IEnumerable<string> currencies, DateOnly today, CancellationToken cancellationToken)
    {
        using StringContent request = FundSourceTools.CreateExchangeRateRequest(currencies, today);
        using HttpResponseMessage response = await httpClient.PostAsync(FundConstants.ExchangeRateAddress, request, cancellationToken);
        return await response.EnsureSuccessStatusCode().Content.ReadAsStringAsync(cancellationToken);
    }
}
