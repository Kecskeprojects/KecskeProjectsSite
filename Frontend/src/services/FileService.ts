import { AxiosHeaders } from "axios";
import type IFileDirectoryJson from "../interface/json/IFileDirectoryJson";
import type IFileJson from "../interface/json/IFileJson";
import Constants from "../enum/Constants";
import FileData from "../models/FileData";
import FileDirectoryData from "../models/FileDirectoryData";
import FileRouteTools from "../tools/files/FileRouteTools";
import FileTools from "../tools/files/FileTools";
import LogTools from "../tools/LogTools";
import BackendServiceTools from "../tools/services/BackendServiceTools";
import ConvertTools from "../tools/services/ConvertTools";
import SortTools from "../tools/SortTools";
import BaseService from "./BaseService";

export default class FileService {
  // The requests of GetFileDirectories still on their way, by the path
  private static readonly fileDirectoryRequests = new Map<string, Promise<Array<FileDirectoryData> | undefined>>();

  // The categories the account can open, by name. Nothing when the request failed
  static async GetCategories(): Promise<Array<FileDirectoryData> | undefined> {
    const { content } = await BaseService.Get<Array<IFileDirectoryJson>>("/File/GetCategories");
    return content && SortTools.sortByName(ConvertTools.ConvertListToType(FileDirectoryData, content));
  }

  // Those inside the one with this path, in no order. Nothing when the request failed. The page and the sidebar ask at the
  // same time, and share one request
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

  // The files in a file directory, in no order. Nothing when the request failed
  static async GetFiles(path: string): Promise<Array<FileData> | undefined> {
    const route = BackendServiceTools.BuildWithTargetPath("/File/GetFileList", path);
    const { content } = await BaseService.Get<Array<IFileJson>>(route);
    return content && ConvertTools.ConvertListToType(FileData, content);
  }

  // The first part of a text file. Nothing when the request failed
  static async GetTextStart(file: FileData): Promise<string | undefined> {
    // There is no first byte to ask for
    if (file.SizeInBytes === 0) {
      return "";
    }

    const address = FileRouteTools.getBackendFileAddress(file.FileDirectoryPath, file.Name);
    const bytes = await BaseService.GetFirstBytes(address, Constants.TextPreviewLength);
    return bytes && FileTools.decodeText(bytes);
  }

  // Sends the file in chunks, one after the other, and tells whether it was saved. The user has been told why not
  static async Upload(
    file: File,
    path: string,
    onProgress: (sentBytes: number) => void,
    signal: AbortSignal,
  ): Promise<boolean> {
    const route = BackendServiceTools.BuildWithTargetPath("/File/Upload", path);
    // Each chunk says where it starts, so the backend can tell when one before it is missing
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
        if (signal.aborted || response.error !== BaseService.NoResponseError) {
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
}
