import type IFundJson from "../interface/json/IFundJson";
import FundData from "../models/FundData";
import ConvertTools from "../tools/ConvertTools";
import BaseService from "./BaseService";

export default class FundService {
  static async GetFunds(this: void): Promise<Array<FundData> | undefined> {
    const { content } = await BaseService.Get<Array<IFundJson>>("/Fund/GetFundList");
    return content && ConvertTools.ConvertListToType(FundData, content);
  }
}
