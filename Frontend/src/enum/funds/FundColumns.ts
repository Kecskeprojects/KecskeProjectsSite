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
    info: "How much the fund moves together with the first picked one, from week to week. 1: they always rise and fall together. 0: they have nothing to do with each other. Below 0: one tends to rise when the other falls.",
    getValue: (fund, years, firstPickedFund) => firstPickedFund && fund.getSimilarity(firstPickedFund, years),
    format: (value) => value.toFixed(2),
  },
  {
    label: "Since",
    info: "The year the fund started. A young fund may not have been through bad years yet, so its figures can look better than those of an old one.",
    getValue: (fund) => fund.StartYear,
    format: String,
  },
  {
    label: "Yearly yield",
    info: "How much the fund gained on average each year, in HUF. Its running fees are already taken off.",
    getValue: (fund, years) => fund.getFigures(years)?.YearlyYield,
    format: FormatTools.formatPercent,
  },
  {
    label: "After inflation",
    info: "The yearly yield without the rise in Hungarian prices. Below zero, the money would buy less than at the start.",
    getValue: (fund, years) => fund.getFigures(years)?.YearlyYieldAfterInflation,
    format: FormatTools.formatPercent,
  },
  {
    label: "Volatility",
    info: "How much the yield changes from week to week, as a yearly figure. The higher it is, the less steady the fund. It says little about closed-end funds, as those protect the capital.",
    getValue: (fund, years) => fund.getFigures(years)?.Volatility,
    format: FormatTools.formatPercent,
  },
  {
    label: "Largest fall",
    info: "The most the fund lost in this time, from a highest price to the lowest one after it.",
    getValue: (fund, years) => fund.getFigures(years)?.LargestFall,
    format: FormatTools.formatPercent,
  },
  {
    label: "Yield/risk",
    info: "How much more the fund made than a money market fund, for each percent of volatility (the Sharpe ratio). Higher is better. Below zero, the money market fund made more.",
    getValue: (fund, years) => fund.getFigures(years)?.YieldForRisk,
    format: (value) => value.toFixed(2),
  },
  {
    label: "Losing periods",
    info: "For those who bought the fund on any day of its history and kept it for this many years: how many of them lost money.",
    getValue: (fund, years) => fund.getFigures(years)?.LosingPeriodShare,
    format: FormatTools.formatPercent,
  },
  {
    label: "Worst period",
    info: "The yearly yield of the unluckiest of those buyers.",
    getValue: (fund, years) => fund.getFigures(years)?.WorstPeriodYearlyYield,
    format: FormatTools.formatPercent,
  },
];

export default FundColumns;
