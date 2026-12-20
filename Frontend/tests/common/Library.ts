import type { InternalAxiosRequestConfig } from "axios";
import type ICategoryJson from "../../src/interface/ICategoryJson";
import type IFileDirectoryJson from "../../src/interface/IFileDirectoryJson";
import { answer, requests, type Answer } from "../mocks/AxiosMock";
import { backendUrl } from "./FakeBackend";

const fileDirectoryListUrl = `${backendUrl}/File/GetFileDirectoryList/`;

export function category(relativePath: string, displayName = relativePath): ICategoryJson {
  return { fileDirectoryId: 1, relativePath, displayName };
}

export function fileDirectory(subPath: string): IFileDirectoryJson {
  return { name: subPath.split("/").at(-1) ?? "", createdAtUtc: "2026-12-01T10:00:00Z", subPath };
}

// Answers the sidebar's requests: the categories, and the file directories inside each path. A path that isn't listed has none,
// and any other request gets what otherwise returns for it
export function answerLibrary(
  categories: Array<ICategoryJson>,
  fileDirectoriesByPath: Record<string, Array<string>> = {},
  otherwise: (config: InternalAxiosRequestConfig) => Answer = () => ({ status: 200, data: {} }),
): void {
  answer((config) => {
    const url = config.url ?? "";
    if (url === `${backendUrl}/FileDirectory/GetCategories`) {
      return { status: 200, data: { content: categories } };
    }

    if (url.startsWith(fileDirectoryListUrl)) {
      const path = decodeURIComponent(url.substring(fileDirectoryListUrl.length));
      const names = fileDirectoriesByPath[path] ?? [];
      return { status: 200, data: { content: names.map((name) => fileDirectory(`${path}/${name}`)) } };
    }

    return otherwise(config);
  });
}

// The paths whose file directories were asked for, in order
export function requestedFileDirectoryLists(): Array<string> {
  return requests
    .map((request) => request.url ?? "")
    .filter((url) => url.startsWith(fileDirectoryListUrl))
    .map((url) => decodeURIComponent(url.substring(fileDirectoryListUrl.length)));
}
