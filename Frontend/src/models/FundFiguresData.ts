import type IFundFiguresJson from "../interface/json/IFundFiguresJson";

// How a fund did over one number of years
export default class FundFiguresData {
  Years: number;
  YearlyYield: number;
  YearlyYieldAfterInflation: number;
  Volatility: number;
  LargestFall: number;
  YieldForRisk: number;
  LosingPeriodShare: number | undefined;
  WorstPeriodYearlyYield: number | undefined;

  constructor(data: IFundFiguresJson) {
    this.Years = data.years;
    this.YearlyYield = data.yearlyYield;
    this.YearlyYieldAfterInflation = data.yearlyYieldAfterInflation;
    this.Volatility = data.volatility;
    this.LargestFall = data.largestFall;
    this.YieldForRisk = data.yieldForRisk;
    this.LosingPeriodShare = data.losingPeriodShare ?? undefined;
    this.WorstPeriodYearlyYield = data.worstPeriodYearlyYield ?? undefined;
  }

  // How much consumer prices rose each year in the same time
  getInflation(): number {
    return (1 + this.YearlyYield) / (1 + this.YearlyYieldAfterInflation) - 1;
  }
}
