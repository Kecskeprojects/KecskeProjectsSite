import type { JSX } from "react";
import Constants from "../../enum/Constants";
import FundChartAxes from "../../enum/funds/FundChartAxes";
import type FundData from "../../models/FundData";
import type FundFiguresData from "../../models/FundFiguresData";
import FormatTools from "../../tools/FormatTools";

// The yield of each fund that is old enough for the years, against its risk
export default function FundRiskChart(props: {
  funds: Array<FundData>;
  // Its yield and the inflation in its time are the two lines, whatever funds are shown
  moneyMarketFund: FundData | undefined;
  years: number;
  pickedFunds: Array<FundData>;
  onPick: (fund: FundData) => void;
}): JSX.Element {
  const { Volatility, YearlyYield } = FundChartAxes;
  const firstPickedFund = props.pickedFunds.at(0);
  const figuresOfYears = props.funds
    .map((fund) => fund.getFigures(props.years))
    .filter((figures) => figures !== undefined);
  const moneyMarketFigures = props.moneyMarketFund?.getFigures(props.years);
  const tooYoungCount = props.funds.length - figuresOfYears.length;

  function isBeyond(value: number, axis: { Lowest: number; Highest: number }): boolean {
    return value < axis.Lowest || value > axis.Highest;
  }

  function isAtTheEnd(figures: FundFiguresData): boolean {
    return isBeyond(figures.Volatility, Volatility) || isBeyond(figures.YearlyYield, YearlyYield);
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
          className={`dot ${isAtTheEnd(figures) ? "hollow" : ""} ${pickedClass}`}
          style={{ opacity: isPicked ? 1 : getOpacity(similarity) }}
        />
        <span className={isOnTheRight ? "fund-label on-the-left" : "fund-label"}>
          {fund.Name}
          <small>
            {FormatTools.formatPercent(figures.YearlyYield)} a year · volatility{" "}
            {FormatTools.formatPercent(figures.Volatility)}
            {similarity === undefined ? null : ` · similarity ${FormatTools.formatRatio(similarity)}`}
          </small>
        </span>
      </button>
    );
  }

  function renderHint(): string {
    if (!firstPickedFund) {
      return "Click a dot to see how similarly the others move.";
    }

    return firstPickedFund.getFigures(props.years)
      ? "The fainter a dot, the more similarly it moves to the first picked."
      : `${firstPickedFund.Name} is younger than ${FormatTools.formatYearCount(props.years)}, so there is nothing to compare.`;
  }

  // Of the two lines, the upper one has its name above it and the lower one below, so the names never meet
  function renderLines(inflation: number, moneyMarketYield: number): JSX.Element {
    const isInflationHigher = inflation > moneyMarketYield;
    return (
      <>
        <div className="chart-line dashed" style={{ bottom: getPosition(inflation, YearlyYield) }}>
          <span className={isInflationHigher ? "line-name above" : "line-name"}>
            Inflation {FormatTools.formatPercent(inflation)}
          </span>
        </div>
        <div className="chart-line dotted" style={{ bottom: getPosition(moneyMarketYield, YearlyYield) }}>
          <span className={isInflationHigher ? "line-name" : "line-name above"}>
            Money market fund {FormatTools.formatPercent(moneyMarketYield)}
          </span>
        </div>
      </>
    );
  }

  return (
    <>
      <figcaption>
        Higher: it yielded more each year. Further left: it fluctuated less. Below the money market fund's line, a fund
        fluctuated more than that one and still made less.
        {figuresOfYears.some((figures) => isAtTheEnd(figures)) ? " Hollow dot: further out than the chart goes." : null}
        {tooYoungCount > 0
          ? ` Younger than ${FormatTools.formatYearCount(props.years)} and not shown: ${tooYoungCount}.`
          : null}
      </figcaption>
      <div className="fund-chart-area">
        {YearlyYield.Marks.map((mark) => (
          <div key={mark} className="chart-line" style={{ bottom: getPosition(mark, YearlyYield) }}>
            <span>{FormatTools.formatShare(mark, 1)}</span>
          </div>
        ))}
        {Volatility.Marks.map((mark) => (
          <span key={mark} className="chart-mark" style={{ left: getPosition(mark, Volatility) }}>
            {FormatTools.formatShare(mark, 1)}
          </span>
        ))}
        {moneyMarketFigures ? renderLines(moneyMarketFigures.getInflation(), moneyMarketFigures.YearlyYield) : null}
        {props.funds.map((fund) => renderDot(fund))}
      </div>
      <p>
        <span>{renderHint()}</span>
        <span>Volatility</span>
      </p>
    </>
  );
}
