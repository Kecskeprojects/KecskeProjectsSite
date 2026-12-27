import { useState, type JSX } from "react";
import type FundData from "../../models/FundData";
import FundFallChart from "./FundFallChart";
import FundRiskChart from "./FundRiskChart";

export default function FundChart(props: {
  funds: Array<FundData>;
  moneyMarketFund: FundData | undefined;
  years: number;
  lastDate: Date;
  pickedFunds: Array<FundData>;
  onPick: (fund: FundData) => void;
}): JSX.Element {
  const [isShowingFalls, setIsShowingFalls] = useState<boolean>(false);

  return (
    <figure className="fund-chart">
      <div className="pills small" role="group" aria-label="Chart">
        <button type="button" className="pill" aria-pressed={!isShowingFalls} onClick={() => setIsShowingFalls(false)}>
          Yield against risk
        </button>
        <button type="button" className="pill" aria-pressed={isShowingFalls} onClick={() => setIsShowingFalls(true)}>
          Falls over time
        </button>
      </div>
      {isShowingFalls ? (
        <FundFallChart pickedFunds={props.pickedFunds} years={props.years} lastDate={props.lastDate} />
      ) : (
        <FundRiskChart
          funds={props.funds}
          moneyMarketFund={props.moneyMarketFund}
          years={props.years}
          pickedFunds={props.pickedFunds}
          onPick={props.onPick}
        />
      )}
      <ul>
        {props.pickedFunds.map((fund, index) => (
          <li key={fund.FundCode}>
            <span className={`fund-key picked-${index + 1}`} />
            {fund.Name}
          </li>
        ))}
      </ul>
    </figure>
  );
}
