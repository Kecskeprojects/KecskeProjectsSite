import type { InternalAxiosRequestConfig } from "axios";
import type ICategoryJson from "../../src/interface/ICategoryJson";
import type IDirectoryDataJson from "../../src/interface/IDirectoryDataJson";
import { answer, requests, type Answer } from "../mocks/AxiosMock";
import { backendUrl } from "./FakeBackend";

const folderListUrl = `${backendUrl}/File/GetDirectoryList/`;

export function category(relativePath: string, displayName = relativePath): ICategoryJson {
  return { fileDirectoryId: 1, relativePath, displayName };
}

export function folder(subPath: string): IDirectoryDataJson {
  return { name: subPath.split("/").at(-1) ?? "", createdAtUtc: "2026-12-01T10:00:00Z", subPath };
}

// Answers the sidebar's requests: the categories, and the folders inside each path. A path that isn't listed has none,
// and any other request gets what otherwise returns for it
export function answerLibrary(
  categories: Array<ICategoryJson>,
  foldersByPath: Record<string, Array<string>> = {},
  otherwise: (config: InternalAxiosRequestConfig) => Answer = () => ({ status: 200, data: {} }),
): void {
  answer((config) => {
    const url = config.url ?? "";
    if (url === `${backendUrl}/FileDirectory/GetCategories`) {
      return { status: 200, data: { content: categories } };
    }

    if (url.startsWith(folderListUrl)) {
      const path = decodeURIComponent(url.substring(folderListUrl.length));
      const names = foldersByPath[path] ?? [];
      return { status: 200, data: { content: names.map((name) => folder(`${path}/${name}`)) } };
    }

    return otherwise(config);
  });
}

// The paths whose folders were asked for, in order
export function requestedFolders(): Array<string> {
  return requests
    .map((request) => request.url ?? "")
    .filter((url) => url.startsWith(folderListUrl))
    .map((url) => decodeURIComponent(url.substring(folderListUrl.length)));
}
