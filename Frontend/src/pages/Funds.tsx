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
  const { data: funds } = useAdminPageData(FundService.GetFunds);
  const [years, setYears] = useState<number>(Constants.DefaultFundYears);
  const [filter, setFilter] = useState<string>("");
  const [pickedFund, setPickedFund] = useState<FundData>();

  // A second click lets the fund go
  function pickHandler(fund: FundData): void {
    setPickedFund(fund === pickedFund ? undefined : fund);
  }

  function renderLead(loadedFunds: Array<FundData>): string {
    const lastPriceDate = new Date(Math.max(...loadedFunds.map((fund) => fund.LastPriceDate.getTime())));
    return `${loadedFunds.length} funds of OTP, in HUF, until ${FormatTools.formatDate(lastPriceDate)}.`;
  }

  function renderFunds(): JSX.Element {
    if (!funds) {
      return (
        <p className="empty list-loading" role="status">
          <Icon name="loading" />
          Loading…
        </p>
      );
    }

    const matchingFunds = FilterTools.filterByName(funds, filter);
    return (
      <>
        <FundChart
          funds={funds.filter((fund) => fund === pickedFund || matchingFunds.includes(fund))}
          years={years}
          pickedFund={pickedFund}
          onPick={pickHandler}
        />
        {/* Made anew for each picked fund, so it starts with its own order */}
        <FundTable
          key={pickedFund?.FundCode}
          funds={matchingFunds}
          years={years}
          pickedFund={pickedFund}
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
        <p className="lead">{funds ? renderLead(funds) : null} Past performance doesn't guarantee future returns.</p>
      </header>
      <FundToolbar years={years} onYears={setYears} filter={filter} onFilter={setFilter} />
      {renderFunds()}
    </div>
  );
}
