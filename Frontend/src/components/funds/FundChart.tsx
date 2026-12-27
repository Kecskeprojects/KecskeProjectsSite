import type { JSX } from "react";
import FundChartAxes from "../../enum/funds/FundChartAxes";
import type FundData from "../../models/FundData";
import FormatTools from "../../tools/FormatTools";

// The yield of each fund that is old enough for the years, against its risk
export default function FundChart(props: { funds: Array<FundData>; years: number }): JSX.Element {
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

  function renderDot(fund: FundData): JSX.Element | null {
    const figures = fund.getFigures(props.years);
    if (!figures) {
      return null;
    }

    const { Volatility, YearlyYield } = FundChartAxes;
    const isAtTheEnd = isBeyond(figures.Volatility, Volatility) || isBeyond(figures.YearlyYield, YearlyYield);
    const isOnTheRight = figures.Volatility > Volatility.Highest / 2;

    return (
      <div
        key={fund.FundCode}
        className="fund-dot"
        style={{
          left: getPosition(figures.Volatility, Volatility),
          bottom: getPosition(figures.YearlyYield, YearlyYield),
        }}
      >
        <span className={isAtTheEnd ? "dot hollow" : "dot"} />
        <span className={isOnTheRight ? "fund-label on-the-left" : "fund-label"}>
          {fund.Name}
          <small>
            {FormatTools.formatPercent(figures.YearlyYield)} a year · volatility{" "}
            {FormatTools.formatPercent(figures.Volatility)}
          </small>
        </span>
      </div>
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
      <p>Volatility</p>
    </figure>
  );
}
