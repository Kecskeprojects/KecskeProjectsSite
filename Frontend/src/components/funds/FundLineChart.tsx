import type { JSX } from "react";
import Constants from "../../enum/Constants";
import type FundData from "../../models/FundData";
import FormatTools from "../../tools/FormatTools";
import FundPriceTools from "../../tools/FundPriceTools";

// A line for each picked fund that is old enough, and one for the price levels if there are any, on each day of the chosen years
export default function FundLineChart(props: {
  pickedFunds: Array<FundData>;
  relativePriceLevels?: Array<number>;
  // The line's values from the prices, in percent
  getValues: (this: void, prices: Array<number>) => Array<number>;
  years: number;
  lastDate: Date;
}): JSX.Element {
  const dayCount = props.years * Constants.WeekdaysInYear;
  const lines = props.pickedFunds
    .filter((fund) => fund.getFigures(props.years))
    .map((fund) => createLine(`picked-${props.pickedFunds.indexOf(fund) + 1}`, fund.RelativePrices));
  if (props.relativePriceLevels) {
    lines.push(createLine("inflation", props.relativePriceLevels));
  }

  // The lines of the axis: at most seven, from the one below the lowest value to the one above the highest
  const values = lines.flatMap((line) => line.values);
  const lowestValue = Math.min(0, ...values);
  const highestValue = Math.max(0, ...values);
  const step = Constants.FundChartSteps.find((step) => highestValue - lowestValue <= 5 * step) ?? 1000;
  const top = Math.ceil(highestValue / step) * step;
  const bottom = Math.min(Math.floor(lowestValue / step) * step, top - step);
  const marks = Array.from({ length: (top - bottom) / step + 1 }, (_, line) => top - line * step);

  function createLine(className: string, prices: Array<number>): { className: string; values: Array<number> } {
    return { className, values: props.getValues(FundPriceTools.getLastYears(prices, props.years)) };
  }

  function getPoints(lineValues: Array<number>): string {
    const firstDay = dayCount - lineValues.length;
    return lineValues.map((value, day) => `${firstDay + day},${top - value}`).join(" ");
  }

  return (
    <div className="fund-chart-area">
      {marks.map((mark) => (
        <div
          key={mark}
          className={mark === 0 ? "chart-line zero" : "chart-line"}
          style={{ top: `${((top - mark) / (top - bottom)) * 100}%` }}
        >
          <span>{mark > 0 ? `+${mark}%` : `${mark}%`}</span>
        </div>
      ))}
      {[0, 1, 2, 3, 4].map((quarter) => (
        <span key={quarter} className="chart-mark date" style={{ left: `${quarter * 25}%` }}>
          {FormatTools.formatMonth(FundPriceTools.getMonthBefore(props.lastDate, props.years * (1 - quarter / 4)))}
        </span>
      ))}
      <svg viewBox={`0 0 ${dayCount} ${top - bottom}`} preserveAspectRatio="none">
        {/* The first one lies above the others */}
        {lines
          .map((line) => <polyline key={line.className} className={line.className} points={getPoints(line.values)} />)
          .toReversed()}
      </svg>
    </div>
  );
}
