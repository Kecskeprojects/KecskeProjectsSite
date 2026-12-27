import type FundData from "../../models/FundData";
import FormatTools from "../../tools/FormatTools";
import Constants from "../Constants";

// The columns of the fund table after the name
const FundColumns: Array<{
  label: string;
  info: string;
  // Nothing if the fund is younger than the years
  getValue: (fund: FundData, years: number, firstPickedFund?: FundData) => number | undefined;
  format: (this: void, value: number) => string;
}> = [
  {
    label: Constants.FundSimilarityColumn,
    info: "How alike the fund's ups and downs are to those of the first picked one, from week to week. 1: always in step, though one can still gain far more. 0: no connection. Below 0: one tends to rise when the other falls.",
    getValue: (fund, years, firstPickedFund) => firstPickedFund && fund.getSimilarity(firstPickedFund, years),
    format: FormatTools.formatRatio,
  },
  {
    label: "Since",
    info: "The year the fund started. The last two columns cover its whole history, so a young fund that has seen no bad years looks better there than an old one.",
    getValue: (fund) => fund.StartYear,
    format: String,
  },
  {
    label: "Yearly yield",
    info: "How much the fund gained on average each year, in HUF. Its running fees are already taken off, but not what buying, selling and taxes cost.",
    getValue: (fund, years) => fund.getFigures(years)?.YearlyYield,
    format: FormatTools.formatPercent,
  },
  {
    label: "After inflation",
    info: "The yearly yield without the rise in Hungarian consumer prices, up to the last published month. Below zero, the money would buy less than at the start.",
    getValue: (fund, years) => fund.getFigures(years)?.YearlyYieldAfterInflation,
    format: FormatTools.formatPercent,
  },
  {
    label: "Volatility",
    info: "How much the yield changes from week to week, scaled up to a year. The higher it is, the less steady the fund: a money market fund has under 1%, most share funds 11 to 20%. It says little about closed-end funds, which protect the money only until the end of their term.",
    getValue: (fund, years) => fund.getFigures(years)?.Volatility,
    format: FormatTools.formatPercent,
  },
  {
    label: "Largest fall",
    info: "The most the fund lost within these years, from a highest price to the lowest one after it.",
    getValue: (fund, years) => fund.getFigures(years)?.LargestFall,
    format: FormatTools.formatPercent,
  },
  {
    label: "Yield/risk",
    info: "How much more the fund made each year than OTP's money market fund, for each percent of volatility (the Sharpe ratio). Above zero, higher is better. Below zero, the money market fund made more, and the order says nothing.",
    getValue: (fund, years) => fund.getFigures(years)?.YieldForRisk,
    format: FormatTools.formatRatio,
  },
  {
    label: "Losing periods",
    info: "For those who bought the fund on any day of its history and kept it for this many years: how many of them lost money, before inflation. Only for funds at least a year older than that.",
    getValue: (fund, years) => fund.getFigures(years)?.LosingPeriodShare,
    format: FormatTools.formatPercent,
  },
  {
    label: "Worst period",
    info: "What the unluckiest of those buyers got, on average each year. It can be long ago, and so worse than the largest fall.",
    getValue: (fund, years) => fund.getFigures(years)?.WorstPeriodYearlyYield,
    format: FormatTools.formatPercent,
  },
];

export default FundColumns;
