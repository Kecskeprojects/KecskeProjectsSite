import type IFundFiguresJson from "./IFundFiguresJson";

export default interface IFundJson {
  fundCode: string;
  name: string;
  // A letter, or empty for a fund with only one series
  series: string;
  // As OTP calls it, in Hungarian, as is the holding time
  type: string;
  currency: string;
  // Dates without a time, such as "2026-12-21"
  startDate: string;
  lastPriceDate: string;
  riskLevel: number;
  holdingTime: string;
  figures: Array<IFundFiguresJson>;
  // From -1 to 1, by the number of years and the other fund's code. None for a fund younger than the years
  similarities: Record<string, Record<string, number | undefined> | undefined>;
  // On each weekday until the last day of all funds, as multiples of the first one
  relativePrices: Array<number>;
}
