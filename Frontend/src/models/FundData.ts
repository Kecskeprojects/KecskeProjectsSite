import FundHoldingTimes from "../enum/funds/FundHoldingTimes";
import FundTypes from "../enum/funds/FundTypes";
import type IFundJson from "../interface/json/IFundJson";
import ConvertTools from "../tools/ConvertTools";
import FundFiguresData from "./FundFiguresData";

export default class FundData {
  FundCode: string;
  Name: string;
  Details: string;
  StartYear: number;
  LastPriceDate: Date;
  Figures: Array<FundFiguresData>;
  Similarities: IFundJson["similarities"];
  RelativePrices: Array<number>;

  constructor(data: IFundJson) {
    const type = FundTypes[data.type] ?? data.type;
    const holdingTime = FundHoldingTimes[data.holdingTime] ?? data.holdingTime;

    this.FundCode = data.fundCode;
    this.Name = data.name;
    const series = data.series ? ` · series ${data.series}` : "";
    this.Details = `${type} · ${data.currency}${series} · risk ${data.riskLevel}/7 · ${holdingTime}`;
    this.StartYear = new Date(data.startDate).getFullYear();
    this.LastPriceDate = new Date(data.lastPriceDate);
    this.Figures = ConvertTools.ConvertListToType(FundFiguresData, data.figures);
    this.Similarities = data.similarities;
    this.RelativePrices = data.relativePrices;
  }

  // Nothing if one of the two is younger than that
  getSimilarity(fund: FundData, years: number): number | undefined {
    return this.Similarities[years]?.[fund.FundCode];
  }

  // Nothing if the fund is younger than that
  getFigures(years: number): FundFiguresData | undefined {
    return this.Figures.find((figures) => figures.Years === years);
  }

  // On each of the last days: -0.2 if the price was a fifth below its highest one in this time so far
  getFalls(dayCount: number): Array<number> {
    let highestPrice = 0;
    return this.RelativePrices.slice(-dayCount).map((price) => {
      highestPrice = Math.max(highestPrice, price);
      return price / highestPrice - 1;
    });
  }
}
