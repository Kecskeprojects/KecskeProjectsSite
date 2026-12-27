import type { JSX } from "react";
import FundTable from "../components/funds/FundTable";
import Icon from "../components/Icon";
import useAdminPageData from "../hooks/useAdminPageData";
import type FundData from "../models/FundData";
import FundService from "../services/FundService";
import FormatTools from "../tools/FormatTools";

export default function Funds(): JSX.Element {
  const { data: funds } = useAdminPageData(FundService.GetFunds);

  function renderLead(loadedFunds: Array<FundData>): string {
    const lastPriceDate = new Date(Math.max(...loadedFunds.map((fund) => fund.LastPriceDate.getTime())));
    return `${loadedFunds.length} funds of OTP over the last 3 years, in HUF, until ${FormatTools.formatDate(lastPriceDate)}.`;
  }

  return (
    <div className="admin-page">
      <header>
        <h1>Funds</h1>
        <p className="lead">{funds ? renderLead(funds) : null} Past performance doesn't guarantee future returns.</p>
      </header>
      {funds ? (
        <FundTable funds={funds} years={3} />
      ) : (
        <p className="empty list-loading" role="status">
          <Icon name="loading" />
          Loading…
        </p>
      )}
    </div>
  );
}
