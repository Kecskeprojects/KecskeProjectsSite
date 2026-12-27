import { useState, type JSX } from "react";
import FundChart from "../components/funds/FundChart";
import FundTable from "../components/funds/FundTable";
import FundToolbar from "../components/funds/FundToolbar";
import Icon from "../components/Icon";
import Constants from "../enum/Constants";
import useAdminPageData from "../hooks/useAdminPageData";
import type FundData from "../models/FundData";
import FundService from "../services/FundService";
import FilterTools from "../tools/FilterTools";
import FormatTools from "../tools/FormatTools";

export default function Funds(): JSX.Element {
  const { data: comparison } = useAdminPageData(FundService.CompareFunds);
  const [years, setYears] = useState<number>(Constants.DefaultFundYears);
  const [filter, setFilter] = useState<string>("");
  const [pickedFunds, setPickedFunds] = useState<Array<FundData>>([]);

  // A second click lets a fund go. If all are picked, another one takes the place of the last
  function pickHandler(fund: FundData): void {
    setPickedFunds(
      pickedFunds.includes(fund)
        ? pickedFunds.filter((pickedFund) => pickedFund !== fund)
        : [...pickedFunds.slice(0, Constants.MaxPickedFunds - 1), fund],
    );
  }

  function getLastDate(loadedFunds: Array<FundData>): Date {
    return new Date(Math.max(...loadedFunds.map((fund) => fund.LastPriceDate.getTime())));
  }

  function renderLead(loadedFunds: Array<FundData>): string {
    return `${loadedFunds.length} funds of OTP, in HUF, with prices up to ${FormatTools.formatDate(getLastDate(loadedFunds))}. One in EUR or USD also moves with the exchange rate.`;
  }

  function renderFunds(): JSX.Element {
    if (!comparison) {
      return (
        <p className="empty list-loading" role="status">
          <Icon name="loading" />
          Loading…
        </p>
      );
    }

    const funds = comparison.Funds;
    const matchingFunds = FilterTools.filterByName(funds, filter);
    return (
      <>
        <FundChart
          funds={funds.filter((fund) => pickedFunds.includes(fund) || matchingFunds.includes(fund))}
          moneyMarketFund={funds.find((fund) => fund.FundCode === Constants.MoneyMarketFundCode)}
          relativePriceLevels={comparison.RelativePriceLevels}
          years={years}
          lastDate={getLastDate(funds)}
          pickedFunds={pickedFunds}
          onPick={pickHandler}
        />
        {/* Made anew when the first picked fund is another one, so it starts with the most similar to it */}
        <FundTable
          key={pickedFunds.at(0)?.FundCode}
          funds={matchingFunds}
          years={years}
          pickedFunds={pickedFunds}
          onPick={pickHandler}
        />
        {matchingFunds.length === 0 ? <p className="empty">No name here matches the filter.</p> : null}
      </>
    );
  }

  return (
    <div className="admin-page">
      <header>
        <h1>Funds</h1>
        <p className="lead">
          {comparison ? renderLead(comparison.Funds) : null} Past performance doesn't guarantee future returns.
        </p>
      </header>
      <FundToolbar years={years} onYears={setYears} filter={filter} onFilter={setFilter} />
      {renderFunds()}
    </div>
  );
}
