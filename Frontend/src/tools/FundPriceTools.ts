import Constants from "../enum/Constants";

// Works on the prices of every weekday
export default class FundPriceTools {
  static getLastYears(prices: Array<number>, years: number): Array<number> {
    return prices.slice(-years * Constants.WeekdaysInYear);
  }

  // In percent, since the first day: 20 if the price was a fifth higher than on that day
  static getGrowth(this: void, prices: Array<number>): Array<number> {
    return prices.map((price) => (price / prices[0] - 1) * 100);
  }

  static getMonthBefore(date: Date, years: number): Date {
    return new Date(date.getFullYear(), date.getMonth() - years * 12);
  }
}
