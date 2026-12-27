import { useState, type JSX } from "react";
import type FundData from "../../models/FundData";
import FundGrowthChart from "./FundGrowthChart";
import FundRiskChart from "./FundRiskChart";

export default function FundChart(props: {
  funds: Array<FundData>;
  moneyMarketFund: FundData | undefined;
  relativePriceLevels: Array<number>;
  years: number;
  lastDate: Date;
  pickedFunds: Array<FundData>;
  onPick: (fund: FundData) => void;
}): JSX.Element {
  const [isShowingGrowth, setIsShowingGrowth] = useState<boolean>(false);

  return (
    <figure className="fund-chart">
      <div className="pills small" role="group" aria-label="Chart">
        <button
          type="button"
          className="pill"
          aria-pressed={!isShowingGrowth}
          onClick={() => setIsShowingGrowth(false)}
        >
          Yield against risk
        </button>
        <button type="button" className="pill" aria-pressed={isShowingGrowth} onClick={() => setIsShowingGrowth(true)}>
          Growth over time
        </button>
      </div>
      {isShowingGrowth ? (
        <FundGrowthChart
          relativePriceLevels={props.relativePriceLevels}
          pickedFunds={props.pickedFunds}
          years={props.years}
          lastDate={props.lastDate}
        />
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
        {isShowingGrowth ? (
          <li>
            <span className="fund-key dashed" />
            Inflation
          </li>
        ) : null}
      </ul>
    </figure>
  );
}
