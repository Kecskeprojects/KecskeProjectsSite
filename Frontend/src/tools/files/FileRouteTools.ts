import Constants from "../../enum/Constants";
import EnvironmentTools from "../EnvironmentTools";
import BackendServiceTools from "../services/BackendServiceTools";

// Between a file directory's path ("Videos/Summer 2024") and its address on the site ("/files/Videos/Summer%202024"), and
// the addresses of a file: in the viewer, and on the backend with its thumbnail
export default class FileRouteTools {
  // The file directory an address shows, or nothing on any other page
  static getFileDirectoryPath(address: string): string | undefined {
    const baseAddress = `${Constants.FileBaseRoute}/`;
    if (!address.startsWith(baseAddress)) {
      return undefined;
    }

    const fileDirectoryPath = address
      .substring(baseAddress.length)
      .split("/")
      .filter((segment) => segment.length > 0)
      .map((segment) => FileRouteTools.decode(segment))
      .join("/");

    return fileDirectoryPath.length > 0 ? fileDirectoryPath : undefined;
  }

  static getAddress(fileDirectoryPath: string): string {
    const segments = fileDirectoryPath.split("/").map((segment) => encodeURIComponent(segment));
    return `${Constants.FileBaseRoute}/${segments.join("/")}`;
  }

  // The file directory's page with the file open in the viewer
  static getViewerAddress(fileDirectoryPath: string, fileName: string): string {
    const query = BackendServiceTools.BuildQuery({ [Constants.FileQueryName]: fileName });
    return `${FileRouteTools.getAddress(fileDirectoryPath)}${query}`;
  }

  static getDownloadAddress(fileDirectoryPath: string, fileName: string): string {
    return FileRouteTools.getFileAddress("/File/GetSingle", fileDirectoryPath, fileName);
  }

  // The backend makes it when it is asked for, and answers 404 if it can't
  static getThumbnailAddress(fileDirectoryPath: string, fileName: string): string {
    return FileRouteTools.getFileAddress("/File/GetThumbnail", fileDirectoryPath, fileName);
  }

  // Whether the current path is this one, or somewhere inside it
  static isOnCurrentPath(fileDirectoryPath: string, currentPath: string | undefined): boolean {
    return currentPath === fileDirectoryPath || (currentPath?.startsWith(`${fileDirectoryPath}/`) ?? false);
  }

  private static getFileAddress(action: string, fileDirectoryPath: string, fileName: string): string {
    const route = BackendServiceTools.BuildWithTargetPath(action, fileDirectoryPath);
    return `${EnvironmentTools.getBackendRoute()}${route}${BackendServiceTools.BuildQuery({ fileName })}`;
  }

  // An address typed by hand can hold a % that encodes nothing: it stays as it is
  private static decode(segment: string): string {
    try {
      return decodeURIComponent(segment);
    } catch {
      return segment;
    }
  }
}
