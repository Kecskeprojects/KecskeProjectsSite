import Constants from "../../enum/Constants";
import EnvironmentTools from "../EnvironmentTools";
import BackendServiceTools from "../services/BackendServiceTools";

// The address of a file directory's page ("/files/Videos/Summer%202024" for "Videos/Summer 2024"), and those of a file: its
// page, which is the viewer, and on the backend the file itself and its thumbnail
export default class FileRouteTools {
  // The last part of the path
  static getName(fileDirectoryPath: string): string {
    return fileDirectoryPath.substring(fileDirectoryPath.lastIndexOf("/") + 1);
  }

  static getPageAddress(fileDirectoryPath: string): string {
    const segments = fileDirectoryPath.split("/").map((segment) => encodeURIComponent(segment));
    return `${Constants.FileBaseRoute}/${segments.join("/")}`;
  }

  // The file directory's page with the file open in the viewer
  static getViewerAddress(fileDirectoryPath: string, fileName: string): string {
    const query = BackendServiceTools.BuildQuery({ [Constants.FileQueryName]: fileName });
    return `${FileRouteTools.getPageAddress(fileDirectoryPath)}${query}`;
  }

  // To show or to download
  static getBackendFileAddress(fileDirectoryPath: string, fileName: string): string {
    return FileRouteTools.getBackendAddress("/File/GetSingle", fileDirectoryPath, fileName);
  }

  // The backend makes it when it is asked for, and answers 404 if it can't
  static getBackendThumbnailAddress(fileDirectoryPath: string, fileName: string): string {
    return FileRouteTools.getBackendAddress("/File/GetThumbnail", fileDirectoryPath, fileName);
  }

  // Whether the current path is this one, or somewhere inside it
  static isOnCurrentPath(fileDirectoryPath: string, currentPath: string | undefined): boolean {
    return currentPath === fileDirectoryPath || (currentPath?.startsWith(`${fileDirectoryPath}/`) ?? false);
  }

  private static getBackendAddress(action: string, fileDirectoryPath: string, fileName: string): string {
    const route = BackendServiceTools.BuildWithTargetPath(action, fileDirectoryPath);
    return `${EnvironmentTools.getBackendRoute()}${route}${BackendServiceTools.BuildQuery({ fileName })}`;
  }
}
