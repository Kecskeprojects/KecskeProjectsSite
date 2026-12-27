import type { JSX } from "react";
import Constants from "../../enum/Constants";
import type FundData from "../../models/FundData";
import FormatTools from "../../tools/FormatTools";

// How much the picked funds' prices, and those in Hungary's shops, have changed on each day since the chosen years began
export default function FundGrowthChart(props: {
  relativePriceLevels: Array<number>;
  pickedFunds: Array<FundData>;
  years: number;
  lastDate: Date;
}): JSX.Element {
  const dayCount = props.years * Constants.WeekdaysInYear;
  const shownFunds = props.pickedFunds.filter((fund) => fund.getFigures(props.years));
  const tooYoungFunds = props.pickedFunds.filter((fund) => !fund.getFigures(props.years));
  const growths = shownFunds.map((fund) => getGrowth(fund.RelativePrices));
  const inflation = getGrowth(props.relativePriceLevels);

  // The lines of the axis: at most seven, from the one below the lowest value to the one above the highest
  const lowestGrowth = Math.min(...inflation, ...growths.flat());
  const highestGrowth = Math.max(...inflation, ...growths.flat());
  const step = Constants.FundGrowthSteps.find((step) => highestGrowth - lowestGrowth <= 5 * step) ?? 1000;
  const bottom = Math.floor(lowestGrowth / step) * step;
  const top = Math.max(Math.ceil(highestGrowth / step) * step, bottom + step);
  const marks = Array.from({ length: (top - bottom) / step + 1 }, (_, line) => top - line * step);

  // In percent: 20 if the price was a fifth higher than on the first of the days
  function getGrowth(relativePrices: Array<number>): Array<number> {
    const prices = relativePrices.slice(-dayCount);
    return prices.map((price) => (price / prices[0] - 1) * 100);
  }

  function getPoints(growth: Array<number>): string {
    const firstDay = dayCount - growth.length;
    return growth.map((value, day) => `${firstDay + day},${top - value}`).join(" ");
  }

  function getMonth(quarter: number): string {
    const monthsBefore = (4 - quarter) * 3 * props.years;
    return FormatTools.formatMonth(new Date(props.lastDate.getFullYear(), props.lastDate.getMonth() - monthsBefore));
  }

  return (
    <>
      <figcaption>
        {props.pickedFunds.length > 0
          ? `How much each fund's price has changed since ${getMonth(0)}, in HUF: at +50%, 100 HUF had become 150. Below the dashed line, the money would buy less than at the start.`
          : `Click up to three names in the table to see how their prices have changed since ${getMonth(0)}.`}
        {tooYoungFunds.length > 0
          ? ` Younger than ${FormatTools.formatYearCount(props.years)} and not shown: ${tooYoungFunds.map((fund) => fund.Name).join(", ")}.`
          : null}
      </figcaption>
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
            {getMonth(quarter)}
          </span>
        ))}
        <svg viewBox={`0 0 ${dayCount} ${top - bottom}`} preserveAspectRatio="none">
          <polyline className="inflation" points={getPoints(inflation)} />
          {/* The first one lies above the others */}
          {shownFunds
            .map((fund, index) => (
              <polyline
                key={fund.FundCode}
                className={`picked-${props.pickedFunds.indexOf(fund) + 1}`}
                points={getPoints(growths[index])}
              />
            ))
            .toReversed()}
        </svg>
      </div>
    </>
  );
}
