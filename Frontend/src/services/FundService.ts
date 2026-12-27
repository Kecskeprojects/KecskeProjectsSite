import type IFundComparisonJson from "../interface/json/IFundComparisonJson";
import FundComparisonData from "../models/FundComparisonData";
import BaseService from "./BaseService";

export default class FundService {
  static async CompareFunds(this: void): Promise<FundComparisonData | undefined> {
    const { content } = await BaseService.Get<IFundComparisonJson>("/Fund/CompareFunds");
    return content && new FundComparisonData(content);
  }
}
