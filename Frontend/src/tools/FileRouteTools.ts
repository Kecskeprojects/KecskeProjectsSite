import Constants from "../enum/Constants";

// Between a folder's path ("Videos/Summer 2024") and its address on the site ("/files/Videos/Summer%202024")
export default class FileRouteTools {
  // The folder an address shows, or nothing on any other page
  static getFolderPath(address: string): string | undefined {
    const baseAddress = `${Constants.FileBaseRoute}/`;
    if (!address.startsWith(baseAddress)) {
      return undefined;
    }

    const folderPath = address
      .substring(baseAddress.length)
      .split("/")
      .filter((segment) => segment.length > 0)
      .map((segment) => FileRouteTools.decode(segment))
      .join("/");

    return folderPath.length > 0 ? folderPath : undefined;
  }

  static getAddress(folderPath: string): string {
    const segments = folderPath.split("/").map((segment) => encodeURIComponent(segment));
    return `${Constants.FileBaseRoute}/${segments.join("/")}`;
  }

  // Whether the current folder is this one, or somewhere inside it
  static isOnCurrentPath(folderPath: string, currentPath: string | undefined): boolean {
    return currentPath === folderPath || (currentPath?.startsWith(`${folderPath}/`) ?? false);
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
