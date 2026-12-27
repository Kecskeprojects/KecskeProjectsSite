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

  // In percent, for somebody who bought at the highest price until then: -20 if it was a fifth lower since
  static getLosses(this: void, prices: Array<number>): Array<number> {
    let highestPrice = 0;
    return prices.map((price) => {
      highestPrice = Math.max(highestPrice, price);
      return (price / highestPrice - 1) * 100;
    });
  }

  // How long that buyer had to wait at most until the loss was made up for
  static getLongestLoss(prices: Array<number>): { months: number; isOngoing: boolean } {
    let days = 0;
    let mostDays = 0;
    for (const loss of FundPriceTools.getLosses(prices)) {
      days = loss < 0 ? days + 1 : 0;
      mostDays = Math.max(mostDays, days);
    }

    const months = Math.round((mostDays / Constants.WeekdaysInYear) * 12);
    return { months: Math.max(months, 1), isOngoing: days === mostDays };
  }

  static getMonthBefore(date: Date, years: number): Date {
    return new Date(date.getFullYear(), date.getMonth() - years * 12);
  }
}
