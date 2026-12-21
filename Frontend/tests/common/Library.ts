import type { InternalAxiosRequestConfig } from "axios";
import type IFileDirectoryJson from "../../src/interface/json/IFileDirectoryJson";
import type IFileJson from "../../src/interface/json/IFileJson";
import { answer, requests, type Answer } from "../mocks/AxiosMock";
import { backendUrl } from "./FakeBackend";

const fileDirectoryListUrl = `${backendUrl}/File/GetFileDirectoryList/`;
const fileListUrl = `${backendUrl}/File/GetFileList/`;

// What a file directory holds. A name alone is another file directory
type Contents = Array<string | IFileDirectoryJson | IFileJson>;

export function fileDirectory(
  path: string,
  itemCount = 0,
  createdAtUtc = "2026-12-01T10:00:00Z",
  roles: Array<string> = [],
): IFileDirectoryJson {
  return { name: path.split("/").at(-1) ?? "", createdAtUtc, path, roles, itemCount };
}

export function category(name: string, itemCount = 0, roles: Array<string> = []): IFileDirectoryJson {
  return fileDirectory(name, itemCount, undefined, roles);
}

export function file(
  fileDirectoryPath: string,
  name: string,
  sizeInBytes = 1024,
  createdAtUtc = "2026-12-02T10:00:00Z",
): IFileJson {
  const extension = /\.[^.]*$/.exec(name)?.[0] ?? "";
  return { name, extension, sizeInBytes, createdAtUtc, identifier: `id-of-${name}`, fileDirectoryPath, hasThumbnail: false, lengthInSeconds: null, width: null, height: null };
}

// The files "1.txt", "2.txt" and so on
export function files(fileDirectoryPath: string, count: number): Array<IFileJson> {
  return Array.from({ length: count }, (_, index) => file(fileDirectoryPath, `${index + 1}.txt`));
}

// Answers the requests for the library: the categories, and what is at each path. A path that isn't given is empty. Any other
// request gets what otherwise returns for it
export function answerLibrary(
  categories: Array<IFileDirectoryJson>,
  contentsByPath: Record<string, Contents> = {},
  otherwise: (config: InternalAxiosRequestConfig) => Answer = () => ({ status: 200, data: {} }),
): void {
  answer((config) => {
    const url = config.url ?? "";
    if (url === `${backendUrl}/File/GetCategories`) {
      return { status: 200, data: { content: categories } };
    }

    if (url.startsWith(fileDirectoryListUrl)) {
      const path = readPath(url, fileDirectoryListUrl);
      const fileDirectories = (contentsByPath[path] ?? [])
        .map((item) => (typeof item === "string" ? fileDirectory(`${path}/${item}`) : item))
        .filter((item) => "itemCount" in item);
      return { status: 200, data: { content: fileDirectories } };
    }

    if (url.startsWith(fileListUrl)) {
      const contents = contentsByPath[readPath(url, fileListUrl)] ?? [];
      return { status: 200, data: { content: contents.filter((item) => typeof item !== "string" && "extension" in item) } };
    }

    return otherwise(config);
  });
}

// The paths whose file directories were asked for, in order
export function requestedFileDirectoryLists(): Array<string> {
  return readPaths(fileDirectoryListUrl);
}

// The paths whose files were asked for, in order
export function requestedFileLists(): Array<string> {
  return readPaths(fileListUrl);
}

function readPaths(listUrl: string): Array<string> {
  return requests
    .map((request) => request.url ?? "")
    .filter((url) => url.startsWith(listUrl))
    .map((url) => readPath(url, listUrl));
}

function readPath(url: string, listUrl: string): string {
  return decodeURIComponent(url.substring(listUrl.length));
}
