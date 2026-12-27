import type { JSX } from "react";
import Constants from "../../enum/Constants";
import FundChartAxes from "../../enum/funds/FundChartAxes";
import type FundData from "../../models/FundData";
import FormatTools from "../../tools/FormatTools";

// The yield of each fund that is old enough for the years, against its risk
export default function FundChart(props: {
  funds: Array<FundData>;
  years: number;
  pickedFunds: Array<FundData>;
  onPick: (fund: FundData) => void;
}): JSX.Element {
  const firstPickedFund = props.pickedFunds.at(0);
  const inflation = props.funds
    .find((fund) => fund.getFigures(props.years))
    ?.getFigures(props.years)
    ?.getInflation();

  function isBeyond(value: number, axis: { Lowest: number; Highest: number }): boolean {
    return value < axis.Lowest || value > axis.Highest;
  }

  function getPosition(value: number, axis: { Lowest: number; Highest: number }): string {
    const valueOnAxis = Math.min(Math.max(value, axis.Lowest), axis.Highest);
    return `${((valueOnAxis - axis.Lowest) / (axis.Highest - axis.Lowest)) * 100}%`;
  }

  function getOpacity(similarity: number | undefined): number {
    return 1 - (1 - Constants.FundDotMinOpacity) * Math.max(similarity ?? 0, 0);
  }

  function renderDot(fund: FundData): JSX.Element | null {
    const figures = fund.getFigures(props.years);
    if (!figures) {
      return null;
    }

    const isPicked = props.pickedFunds.includes(fund);
    const pickedClass = isPicked ? `picked-${props.pickedFunds.indexOf(fund) + 1}` : "";
    const similarity = fund === firstPickedFund ? undefined : firstPickedFund?.getSimilarity(fund, props.years);
    const { Volatility, YearlyYield } = FundChartAxes;
    const isAtTheEnd = isBeyond(figures.Volatility, Volatility) || isBeyond(figures.YearlyYield, YearlyYield);
    const isOnTheRight = figures.Volatility > Volatility.Highest / 2;

    return (
      <button
        key={fund.FundCode}
        type="button"
        className="fund-dot"
        aria-label={`${fund.Name} in the chart`}
        aria-pressed={isPicked}
        // The Tab key goes through the names in the table instead
        tabIndex={-1}
        onClick={() => props.onPick(fund)}
        style={{
          left: getPosition(figures.Volatility, Volatility),
          bottom: getPosition(figures.YearlyYield, YearlyYield),
        }}
      >
        <span
          className={`dot ${isAtTheEnd ? "hollow" : ""} ${pickedClass}`}
          style={{ opacity: isPicked ? 1 : getOpacity(similarity) }}
        />
        <span className={isOnTheRight ? "fund-label on-the-left" : "fund-label"}>
          {fund.Name}
          <small>
            {FormatTools.formatPercent(figures.YearlyYield)} a year · volatility{" "}
            {FormatTools.formatPercent(figures.Volatility)}
            {similarity === undefined ? null : ` · similarity ${similarity.toFixed(2)}`}
          </small>
        </span>
      </button>
    );
  }

  return (
    <figure className="fund-chart">
      <figcaption>
        <strong>Yield against risk</strong> Higher: it yielded more. Further left: it fluctuated less.
        {inflation === undefined ? null : ` Dashed line: inflation, ${FormatTools.formatPercent(inflation)} a year.`}
      </figcaption>
      <div className="fund-chart-area">
        {FundChartAxes.YearlyYield.Marks.map((mark) => (
          <div key={mark} className="yield-line" style={{ bottom: getPosition(mark, FundChartAxes.YearlyYield) }}>
            <span>{FormatTools.formatShare(mark, 1)}</span>
          </div>
        ))}
        {FundChartAxes.Volatility.Marks.map((mark) => (
          <span key={mark} className="volatility-mark" style={{ left: getPosition(mark, FundChartAxes.Volatility) }}>
            {FormatTools.formatShare(mark, 1)}
          </span>
        ))}
        {inflation === undefined ? null : (
          <div className="yield-line dashed" style={{ bottom: getPosition(inflation, FundChartAxes.YearlyYield) }} />
        )}
        {props.funds.map((fund) => renderDot(fund))}
      </div>
      <p>
        <span>
          {firstPickedFund
            ? "The fainter a dot, the more similarly it moves to the first picked."
            : "Click a dot to see how similarly the others move."}
        </span>
        <span>Volatility</span>
      </p>
    </figure>
  );
}
