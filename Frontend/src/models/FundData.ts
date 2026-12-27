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

  constructor(data: IFundJson) {
    const type = FundTypes[data.type] ?? data.type;
    const holdingTime = FundHoldingTimes[data.holdingTime] ?? data.holdingTime;

    this.FundCode = data.fundCode;
    this.Name = data.name;
    this.Details = `${type} · ${data.currency} · risk ${data.riskLevel}/7 · ${holdingTime}`;
    this.StartYear = new Date(data.startDate).getFullYear();
    this.LastPriceDate = new Date(data.lastPriceDate);
    this.Figures = ConvertTools.ConvertListToType(FundFiguresData, data.figures);
  }

  // Nothing if the fund is younger than that
  getFigures(years: number): FundFiguresData | undefined {
    return this.Figures.find((figures) => figures.Years === years);
  }
}
