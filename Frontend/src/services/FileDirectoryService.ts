import type IFileDirectoryJson from "../interface/json/IFileDirectoryJson";
import type IFileDirectoryRowJson from "../interface/json/IFileDirectoryRowJson";
import FileDirectoryData from "../models/FileDirectoryData";
import FileDirectoryRowData from "../models/FileDirectoryRowData";
import type ResponseObject from "../models/ResponseObject";
import BackendServiceTools from "../tools/services/BackendServiceTools";
import ConvertTools from "../tools/services/ConvertTools";
import SortTools from "../tools/SortTools";
import BaseService from "./BaseService";

export default class FileDirectoryService {
  static async GetCategories(): Promise<Array<FileDirectoryData> | undefined> {
    const { content } = await BaseService.Get<Array<IFileDirectoryJson>>("/FileDirectory/GetCategories");
    return content && SortTools.sortByName(ConvertTools.ConvertListToType(FileDirectoryData, content));
  }

  // The missing ones first, as they need something done
  static async GetFileDirectoryRows(this: void): Promise<Array<FileDirectoryRowData> | undefined> {
    const { content } = await BaseService.Get<Array<IFileDirectoryRowJson>>("/FileDirectory/GetFileDirectoryRows");
    const rows = content && SortTools.sortByName(ConvertTools.ConvertListToType(FileDirectoryRowData, content));
    return rows?.toSorted((a, b) => Number(b.IsMissing) - Number(a.IsMissing));
  }

  static SaveFileDirectoryRow(path: string, roles: Array<string>): Promise<ResponseObject> {
    const form = new FormData();
    roles.forEach((role) => form.append("roles", role));

    const route = BackendServiceTools.BuildWithTargetPath("/FileDirectory/SaveFileDirectoryRow", path);
    return BaseService.Put(route, null, form);
  }

  static RemoveFileDirectoryRow(path: string): Promise<ResponseObject> {
    return BaseService.Delete(BackendServiceTools.BuildWithTargetPath("/FileDirectory/RemoveFileDirectoryRow", path));
  }
}
