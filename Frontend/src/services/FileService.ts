import type IFileDirectoryJson from "../interface/json/IFileDirectoryJson";
import type IFileJson from "../interface/json/IFileJson";
import Constants from "../enum/Constants";
import FileData from "../models/FileData";
import FileDirectoryData from "../models/FileDirectoryData";
import type ResponseObject from "../models/ResponseObject";
import FileRouteTools from "../tools/files/FileRouteTools";
import FileTools from "../tools/files/FileTools";
import BackendServiceTools from "../tools/services/BackendServiceTools";
import ConvertTools from "../tools/services/ConvertTools";
import SortTools from "../tools/SortTools";
import BaseService from "./BaseService";

export default class FileService {
  // The categories the account can open, by name. Nothing when the request failed
  static async GetCategories(): Promise<Array<FileDirectoryData> | undefined> {
    const { content } = await BaseService.Get<Array<IFileDirectoryJson>>("/File/GetCategories");
    return content && SortTools.sortByName(ConvertTools.ConvertListToType(FileDirectoryData, content));
  }

  // Those inside the one with this path, in no order. Nothing when the request failed
  static async GetFileDirectories(path: string): Promise<Array<FileDirectoryData> | undefined> {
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

  // Sends the file in chunks, one after the other. Gives why it failed, or nothing once the file is saved. The caller shows it
  static async Upload(
    file: File,
    path: string,
    onProgress: (sentBytes: number) => void,
    signal: AbortSignal,
  ): Promise<string | undefined> {
    // Each chunk says where it starts, so the backend can tell when one before it is missing
    let offset = 0;

    for (const chunk of FileTools.getBlobChunksByLimit(file)) {
      const response = await FileService.UploadChunk(file, path, chunk, offset, onProgress, signal);
      if (!response.status || response.status >= 400) {
        // An error page of IIS itself has no text for the user
        return response.error ?? `${file.name} couldn't be uploaded.`;
      }

      offset += chunk.size;
      onProgress(offset);
    }

    return undefined;
  }

  // Again a few times when the server doesn't answer or has an error of its own. What it refuses, it would refuse again
  private static async UploadChunk(
    file: File,
    path: string,
    chunk: Blob,
    offset: number,
    onProgress: (sentBytes: number) => void,
    signal: AbortSignal,
  ): Promise<ResponseObject> {
    const route = BackendServiceTools.BuildWithTargetPath("/File/Upload", path);
    // The backend needs the name before the content
    const body = new FormData();
    body.append("fileName", file.name);
    body.append("file", chunk);

    // The request is a little larger than the chunk in it
    const send = () =>
      BaseService.Post(route, { offset, totalSize: file.size }, body, {
        onUploadProgress: ({ loaded }) => onProgress(offset + Math.min(loaded, chunk.size)),
        signal,
        isErrorSilent: true,
      });

    let response = await send();
    for (const delay of Constants.UploadRetryDelaysInMs) {
      if (signal.aborted || (response.status && response.status < 500)) {
        break;
      }

      onProgress(offset);
      await FileService.Wait(delay, signal);
      response = await send();
    }

    return response;
  }

  // Shorter if the signal comes first
  private static Wait(delayInMs: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
      setTimeout(resolve, delayInMs);
      signal.addEventListener("abort", () => resolve(), { once: true });
    });
  }
}
