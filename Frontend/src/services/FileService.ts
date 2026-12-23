import type { AxiosProgressEvent } from "axios";
import type IFileDirectoryJson from "../interface/json/IFileDirectoryJson";
import type IFileJson from "../interface/json/IFileJson";
import Constants from "../enum/Constants";
import FileData from "../models/FileData";
import FileDirectoryData from "../models/FileDirectoryData";
import ResponseObject from "../models/ResponseObject";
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

  // The answer's error names the file that failed; BaseService has already shown the reason
  static async Upload(
    fileData: FormData,
    targetPath?: string,
    onUploadProgress?: (progressEvent: AxiosProgressEvent) => void,
  ): Promise<ResponseObject | undefined> {
    const files = FileTools.getFileData(fileData);
    if (!files || files.length === 0) {
      return;
    }

    const route = BackendServiceTools.BuildWithTargetPath(
      "/File/Upload",
      targetPath,
    );

    for (const file of files) {
      // Each chunk says where it starts, so the backend only appends it right after the previous one
      let offset = 0;

      for (const blob of FileTools.getBlobChunksByLimit(file)) {
        const partialFormData = FileTools.getFileUploadData(fileData, file);
        partialFormData.append("file", blob);

        const response = await BaseService.Post(
          route,
          { offset: offset, totalSize: file.size },
          partialFormData,
          onUploadProgress,
        );

        if (response.error) {
          return new ResponseObject({ error: `Error during the upload of ${file.name}!` });
        }

        offset += blob.size;
      }
    }

    return new ResponseObject({ message: files.length === 1 ? "File uploaded!" : `${files.length} files uploaded!` });
  }
}
