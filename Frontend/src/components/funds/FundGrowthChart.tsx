import type { JSX } from "react";
import type FundData from "../../models/FundData";
import FormatTools from "../../tools/FormatTools";
import FundPriceTools from "../../tools/FundPriceTools";
import FundLineChart from "./FundLineChart";

// How much the picked funds' prices, and those in Hungary's shops, have changed since the chosen years began
export default function FundGrowthChart(props: {
  relativePriceLevels: Array<number>;
  pickedFunds: Array<FundData>;
  years: number;
  lastDate: Date;
}): JSX.Element {
  const start = FormatTools.formatMonth(FundPriceTools.getMonthBefore(props.lastDate, props.years));
  const tooYoungFunds = props.pickedFunds.filter((fund) => !fund.getFigures(props.years));

  return (
    <>
      <figcaption>
        {props.pickedFunds.length > 0
          ? `How much each fund's price has changed since ${start}, in HUF: at +50%, 100 HUF had become 150. Below the dashed line, the money would buy less than at the start.`
          : `Click up to three names in the table to see how their prices have changed since ${start}.`}
        {tooYoungFunds.length > 0
          ? ` Younger than ${FormatTools.formatYearCount(props.years)} and not shown: ${tooYoungFunds.map((fund) => fund.Name).join(", ")}.`
          : null}
      </figcaption>
      <FundLineChart
        pickedFunds={props.pickedFunds}
        relativePriceLevels={props.relativePriceLevels}
        getValues={FundPriceTools.getGrowth}
        years={props.years}
        lastDate={props.lastDate}
      />
    </>
  );
}
