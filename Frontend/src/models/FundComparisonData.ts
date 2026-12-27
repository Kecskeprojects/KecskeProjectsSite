import type IFundComparisonJson from "../interface/json/IFundComparisonJson";
import ConvertTools from "../tools/ConvertTools";
import FundData from "./FundData";

export default class FundComparisonData {
  Funds: Array<FundData>;
  RelativePriceLevels: Array<number>;

  constructor(data: IFundComparisonJson) {
    this.Funds = ConvertTools.ConvertListToType(FundData, data.funds);
    this.RelativePriceLevels = data.relativePriceLevels;
  }
}
