import type { JSX } from "react";
import Constants from "../../enum/Constants";
import type FundData from "../../models/FundData";
import FormatTools from "../../tools/FormatTools";

// How far the picked funds were below their highest price so far, on each day until the last one
export default function FundFallChart(props: {
  pickedFunds: Array<FundData>;
  years: number;
  lastDate: Date;
}): JSX.Element {
  const dayCount = props.years * Constants.WeekdaysInYear;
  const falls = props.pickedFunds.map((fund) => fund.getFalls(dayCount));
  // The axis goes down to the next ten percent below the deepest fall
  const lineCount = Math.max(1, Math.ceil(-Math.min(...falls.flat()) * 10));

  // All lines end on the same day, and a young fund's starts later.
  // In percent, as Chrome on a phone draws stripes over the whole page if the lines are stretched much more
  function getPoints(fundFalls: Array<number>): string {
    const firstDay = dayCount - fundFalls.length;
    return fundFalls.map((fall, day) => `${firstDay + day},${-fall * 100}`).join(" ");
  }

  function renderDate(quarter: number): JSX.Element {
    const monthsBefore = (4 - quarter) * 3 * props.years;
    const date = new Date(props.lastDate.getFullYear(), props.lastDate.getMonth() - monthsBefore);
    return (
      <span key={quarter} className="chart-mark date" style={{ left: `${quarter * 25}%` }}>
        {FormatTools.formatMonth(date)}
      </span>
    );
  }

  return (
    <>
      <figcaption>
        {props.pickedFunds.length > 0
          ? "How far each fund was below its highest price so far."
          : "Click a fund's name in the table to see how far it was below its highest price so far."}
      </figcaption>
      <ul>
        {props.pickedFunds.map((fund, index) => (
          <li key={fund.FundCode}>
            <span className={`fund-key picked-${index + 1}`} />
            {fund.Name}
          </li>
        ))}
      </ul>
      <div className="fund-chart-area">
        {Array.from({ length: lineCount + 1 }, (_, line) => (
          <div key={line} className="chart-line" style={{ top: `${(line / lineCount) * 100}%` }}>
            <span>{FormatTools.formatShare(-line, 10)}</span>
          </div>
        ))}
        {[0, 1, 2, 3, 4].map((quarter) => renderDate(quarter))}
        <svg viewBox={`0 0 ${dayCount} ${lineCount * 10}`} preserveAspectRatio="none">
          {/* The first one lies above the others */}
          {falls
            .map((fundFalls, index) => (
              <polyline key={index} className={`picked-${index + 1}`} points={getPoints(fundFalls)} />
            ))
            .toReversed()}
        </svg>
      </div>
    </>
  );
}
