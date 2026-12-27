import { useState, type JSX } from "react";
import FundChartEnum from "../../enum/funds/FundChartEnum";
import type FundData from "../../models/FundData";
import FormatTools from "../../tools/FormatTools";
import FundPriceTools from "../../tools/FundPriceTools";
import FundGrowthChart from "./FundGrowthChart";
import FundLossChart from "./FundLossChart";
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
  const [chart, setChart] = useState<string>(FundChartEnum.Risk);

  // What a chart has to say of a picked fund, beside its name
  function getNote(fund: FundData): string {
    const figures = fund.getFigures(props.years);
    if (!figures) {
      return `: younger than ${FormatTools.formatYearCount(props.years)}, not shown`;
    }

    if (chart !== FundChartEnum.Loss) {
      return "";
    }

    const { months, isOngoing } = FundPriceTools.getLongestLoss(
      FundPriceTools.getLastYears(fund.RelativePrices, props.years),
    );
    return `: ${FormatTools.formatPercent(figures.LargestFall)}, ${FormatTools.formatMonthCount(months)}${isOngoing ? " so far" : ""}`;
  }

  function renderChart(): JSX.Element {
    switch (chart) {
      case FundChartEnum.Growth:
        return (
          <FundGrowthChart
            relativePriceLevels={props.relativePriceLevels}
            pickedFunds={props.pickedFunds}
            years={props.years}
            lastDate={props.lastDate}
          />
        );
      case FundChartEnum.Loss:
        return <FundLossChart pickedFunds={props.pickedFunds} years={props.years} lastDate={props.lastDate} />;
      default:
        return (
          <FundRiskChart
            funds={props.funds}
            moneyMarketFund={props.moneyMarketFund}
            years={props.years}
            pickedFunds={props.pickedFunds}
            onPick={props.onPick}
          />
        );
    }
  }

  return (
    <figure className="fund-chart">
      <div className="pills small" role="group" aria-label="Chart">
        {Object.values(FundChartEnum).map((name) => (
          <button
            key={name}
            type="button"
            className="pill"
            aria-pressed={name === chart}
            onClick={() => setChart(name)}
          >
            {name}
          </button>
        ))}
      </div>
      {renderChart()}
      <ul>
        {props.pickedFunds.map((fund, index) => (
          <li key={fund.FundCode}>
            <span className={`fund-key picked-${index + 1}`} />
            {fund.Name}
            {getNote(fund)}
          </li>
        ))}
        {chart === FundChartEnum.Growth ? (
          <li>
            <span className="fund-key dashed" />
            Inflation
          </li>
        ) : null}
      </ul>
    </figure>
  );
}
