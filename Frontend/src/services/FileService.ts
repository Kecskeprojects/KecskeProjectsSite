import { AxiosHeaders } from "axios";
import type IFileDirectoryJson from "../interface/json/IFileDirectoryJson";
import type IFileDirectoryRowJson from "../interface/json/IFileDirectoryRowJson";
import type IFileJson from "../interface/json/IFileJson";
import Constants from "../enum/Constants";
import FileData from "../models/FileData";
import FileDirectoryData from "../models/FileDirectoryData";
import FileDirectoryRowData from "../models/FileDirectoryRowData";
import type ResponseObject from "../models/ResponseObject";
import FileRouteTools from "../tools/files/FileRouteTools";
import FileTools from "../tools/files/FileTools";
import LogTools from "../tools/LogTools";
import BackendServiceTools from "../tools/services/BackendServiceTools";
import ConvertTools from "../tools/services/ConvertTools";
import SortTools from "../tools/SortTools";
import BaseService from "./BaseService";

export default class FileService {
  // Those still on their way, by the path
  private static readonly fileDirectoryRequests = new Map<string, Promise<Array<FileDirectoryData> | undefined>>();

  static async GetCategories(): Promise<Array<FileDirectoryData> | undefined> {
    const { content } = await BaseService.Get<Array<IFileDirectoryJson>>("/File/GetCategories");
    return content && SortTools.sortByName(ConvertTools.ConvertListToType(FileDirectoryData, content));
  }

  // The page and the sidebar ask at the same time, and share one request
  static async GetFileDirectories(path: string): Promise<Array<FileDirectoryData> | undefined> {
    let request = FileService.fileDirectoryRequests.get(path);
    if (!request) {
      request = FileService.requestFileDirectories(path).finally(() => FileService.fileDirectoryRequests.delete(path));
      FileService.fileDirectoryRequests.set(path, request);
    }

    return request;
  }

  private static async requestFileDirectories(path: string): Promise<Array<FileDirectoryData> | undefined> {
    const route = BackendServiceTools.BuildWithTargetPath("/File/GetFileDirectoryList", path);
    const { content } = await BaseService.Get<Array<IFileDirectoryJson>>(route);
    return content && ConvertTools.ConvertListToType(FileDirectoryData, content);
  }

  static async GetFiles(path: string): Promise<Array<FileData> | undefined> {
    const route = BackendServiceTools.BuildWithTargetPath("/File/GetFileList", path);
    const { content } = await BaseService.Get<Array<IFileJson>>(route);
    return content && ConvertTools.ConvertListToType(FileData, content);
  }

  static async GetTextStart(file: FileData): Promise<string | undefined> {
    // There is no first byte to ask for
    if (file.SizeInBytes === 0) {
      return "";
    }

    const address = FileRouteTools.getBackendFileAddress(file.FileDirectoryPath, file.Name);
    const bytes = await BaseService.GetFirstBytes(address, Constants.TextPreviewLength);
    return bytes && FileTools.decodeText(bytes);
  }

  // Tells whether the file was saved. The user has been told why not
  static async Upload(
    file: File,
    path: string,
    onProgress: (sentBytes: number) => void,
    signal: AbortSignal,
  ): Promise<boolean> {
    const route = BackendServiceTools.BuildWithTargetPath("/File/Upload", path);
    let offset = 0;

    for (const chunk of FileTools.getBlobChunksByLimit(file)) {
      const send = () =>
        BaseService.Post(
          route,
          { fileName: file.name, offset, totalSize: file.size },
          chunk,
          ({ loaded }) => onProgress(offset + loaded),
          undefined,
          // Otherwise axios sends the chunk as a form, and the backend would read it as one
          new AxiosHeaders({ "Content-Type": "application/octet-stream" }),
          signal,
        );

      let response = await send();
      for (const delay of Constants.UploadRetryDelaysInMs) {
        if (signal.aborted || response.error !== Constants.NoResponseError) {
          break;
        }

        await new Promise((resolve) => {
          setTimeout(resolve, delay);
          signal.addEventListener("abort", resolve, { once: true });
        });
        response = await send();
      }

      // Every chunk that arrives is answered with a message
      if (!response.message) {
        // An error page of IIS itself has no reason in it that BaseService could have shown
        if (!response.error) {
          LogTools.setErrorNotification(`${file.name} couldn't be uploaded.`);
        }

        return false;
      }

      offset += chunk.size;
    }

    return true;
  }

  // The missing ones first, as they need something done
  static async GetFileDirectoryRows(this: void): Promise<Array<FileDirectoryRowData> | undefined> {
    const { content } = await BaseService.Get<Array<IFileDirectoryRowJson>>("/File/GetFileDirectoryRows");
    const rows = content && SortTools.sortByName(ConvertTools.ConvertListToType(FileDirectoryRowData, content));
    return rows?.toSorted((a, b) => Number(b.IsMissing) - Number(a.IsMissing));
  }

  static SaveFileDirectoryRow(path: string, roles: Array<string>): Promise<ResponseObject> {
    const form = new FormData();
    roles.forEach((role) => form.append("roles", role));

    return BaseService.Put(BackendServiceTools.BuildWithTargetPath("/File/SaveFileDirectoryRow", path), null, form);
  }

  static RemoveFileDirectoryRow(path: string): Promise<ResponseObject> {
    return BaseService.Delete(BackendServiceTools.BuildWithTargetPath("/File/RemoveFileDirectoryRow", path));
  }
}
