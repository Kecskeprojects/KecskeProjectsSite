import type IFundFiguresJson from "./IFundFiguresJson";

export default interface IFundJson {
  fundCode: string;
  name: string;
  // As OTP calls it, in Hungarian, as is the holding time
  type: string;
  currency: string;
  // Dates without a time, such as "2026-12-21"
  startDate: string;
  lastPriceDate: string;
  riskLevel: number;
  holdingTime: string;
  figures: Array<IFundFiguresJson>;
}
