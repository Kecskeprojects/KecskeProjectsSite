import type { JSX } from "react";
import type FundData from "../../models/FundData";
import FormatTools from "../../tools/FormatTools";
import FundPriceTools from "../../tools/FundPriceTools";
import FundLineChart from "./FundLineChart";

// How far each picked fund's price was below its highest one so far, as the loss of somebody who had bought it then
export default function FundLossChart(props: {
  pickedFunds: Array<FundData>;
  years: number;
  lastDate: Date;
}): JSX.Element {
  const start = FormatTools.formatMonth(FundPriceTools.getMonthBefore(props.lastDate, props.years));

  return (
    <>
      <figcaption>
        {props.pickedFunds.length > 0
          ? `If you had bought at the worst moment since ${start}: how far down you would have been on each day. At 0%, nobody who had bought since then was at a loss. Beside each name: the deepest loss, and the longest wait until one was made up for.`
          : `Click up to three names in the table to see how much you would have been down if you had bought at the worst moment since ${start}.`}
      </figcaption>
      <FundLineChart
        pickedFunds={props.pickedFunds}
        getValues={FundPriceTools.getLosses}
        years={props.years}
        lastDate={props.lastDate}
      />
    </>
  );
}
