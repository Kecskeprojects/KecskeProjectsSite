// Each but the years and the yield for the risk is a fraction: 0.05 is 5%
export default interface IFundFiguresJson {
  years: number;
  yearlyYield: number;
  yearlyYieldAfterInflation: number;
  volatility: number;
  largestFall: number;
  yieldForRisk: number;
  losingPeriodShare: number;
  worstPeriodYearlyYield: number;
}
