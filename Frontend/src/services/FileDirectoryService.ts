import type ICategoryJson from "../interface/ICategoryJson";
import CategoryData from "../models/CategoryData";
import ConvertTools from "../tools/ConvertTools";
import BaseService from "./BaseService";

export default class FileDirectoryService {
  // The categories the account can open, by name: in English, so the order is the same on every device
  static async GetCategories(): Promise<Array<CategoryData>> {
    const rawDataList = await BaseService.Get<Array<ICategoryJson>>("/FileDirectory/GetCategories");
    return ConvertTools.ConvertListToType(CategoryData, rawDataList.content).sort((a, b) =>
      a.Name.localeCompare(b.Name, "en"),
    );
  }
}
