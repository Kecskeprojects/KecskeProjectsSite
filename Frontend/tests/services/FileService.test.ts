import type { InternalAxiosRequestConfig } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import FileTypeEnum from "../../src/enum/FileTypeEnum";
import FileService from "../../src/services/FileService";
import EnvironmentTools from "../../src/tools/EnvironmentTools";
import FileTools from "../../src/tools/FileTools";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { catchNotifications } from "../common/Notifications";
import { answer, answerEveryRequestWith, requests } from "../mocks/AxiosMock";

// The chunk size comes from VITE_MAX_FILE_UPLOAD_SIZE_IN_GB; 10 bytes keeps the files small
const chunkSizeInBytes = 10;

setUpFakeBackend();

beforeEach(() => {
  vi.spyOn(EnvironmentTools, "getFileSizeLimit").mockReturnValue(chunkSizeInBytes / FileTools.getGBInBytes(1));
  catchNotifications();
});

function fileOfSize(size: number, name: string): File {
  return new File([new Uint8Array(size)], name);
}

function formWith(...files: Array<File>): FormData {
  const form = new FormData();
  files.forEach((file) => form.append("file", file));
  return form;
}

// What each request sent: the query, the "fileName" field and the size of the chunk
function sent(config: InternalAxiosRequestConfig) {
  const query = new URL(config.url ?? "").searchParams;
  const body = config.data as FormData;
  return {
    offset: query.get("offset"),
    totalSize: query.get("totalSize"),
    fileName: body.get("fileName"),
    chunkSize: (body.get("file") as Blob).size,
  };
}

describe("GetSingleFileEndpoint", () => {
  // The download and video URL: the file directories, then the file's identifier, without a double slash after the action
  it("builds the backend URL of the file", () => {
    expect(FileService.GetSingleFileEndpoint("Videos/2024", "abc123")).toBe(
      `${backendUrl}/File/GetSingle/Videos/2024/abc123`,
    );
  });

  it("needs an identifier", () => {
    expect(() => FileService.GetSingleFileEndpoint("Videos", undefined)).toThrow();
  });
});

describe("GetFiles and GetFileDirectories", () => {
  it("ask for the file directory's files and build the models", async () => {
    answerEveryRequestWith(200, { content: [{ name: "a.mp4", extension: ".mp4", subPath: "Videos/2024" }] });

    const files = await FileService.GetFiles("Videos/2024");

    expect(requests[0].url).toBe(`${backendUrl}/File/GetFileList/Videos/2024`);
    expect(files.map((file) => file.Type)).toEqual([FileTypeEnum.Video]);
  });

  it("ask for the file directory's file directories and build the models", async () => {
    answerEveryRequestWith(200, { content: [{ name: "2024", subPath: "Videos/2024" }] });

    const fileDirectories = await FileService.GetFileDirectories("Videos");

    expect(requests[0].url).toBe(`${backendUrl}/File/GetFileDirectoryList/Videos`);
    expect(fileDirectories.map((fileDirectory) => fileDirectory.SubPath)).toEqual(["Videos/2024"]);
  });

  it("give an empty list when the backend refuses", async () => {
    answerEveryRequestWith(403, { error: "You do not have permission to access this directory." });

    expect(await FileService.GetFiles("Videos")).toEqual([]);
    expect(await FileService.GetFileDirectories("Videos")).toEqual([]);
  });
});

// Each chunk says where it starts and how big the whole file is, so the backend appends it only right after the previous one
describe("Upload", () => {
  it("sends a small file in one request, with its name before the file part", async () => {
    answerEveryRequestWith(200, { message: "File uploaded." });

    const result = await FileService.Upload(formWith(fileOfSize(5, "a.bin")), "Videos");

    expect(result).toBe("File uploaded successfully!");
    expect(requests.map((request) => request.url)).toEqual([
      `${backendUrl}/File/Upload/Videos?offset=0&totalSize=5`,
    ]);
    expect([...(requests[0].data as FormData).keys()]).toEqual(["fileName", "file"]);
    expect(sent(requests[0])).toEqual({ offset: "0", totalSize: "5", fileName: "a.bin", chunkSize: 5 });
  });

  it("sends a larger file in chunks, each starting where the previous one ended", async () => {
    answerEveryRequestWith(200, { message: "Part of the file received." });

    await FileService.Upload(formWith(fileOfSize(25, "a.bin")), "Videos");

    expect(requests.map(sent)).toEqual([
      { offset: "0", totalSize: "25", fileName: "a.bin", chunkSize: 10 },
      { offset: "10", totalSize: "25", fileName: "a.bin", chunkSize: 10 },
      { offset: "20", totalSize: "25", fileName: "a.bin", chunkSize: 5 },
    ]);
  });

  // Only the first chunk of the first file used to be saved (fixed 2026-11-25)
  it("sends every file, each from offset 0", async () => {
    answerEveryRequestWith(200, { message: "File uploaded." });

    const result = await FileService.Upload(formWith(fileOfSize(5, "a.bin"), fileOfSize(15, "b.bin")), "Videos");

    expect(result).toBe("File uploaded successfully!");
    expect(requests.map(sent)).toEqual([
      { offset: "0", totalSize: "5", fileName: "a.bin", chunkSize: 5 },
      { offset: "0", totalSize: "15", fileName: "b.bin", chunkSize: 10 },
      { offset: "10", totalSize: "15", fileName: "b.bin", chunkSize: 5 },
    ]);
  });

  it("stops at a refused chunk and names the file", async () => {
    answer((_, index) =>
      index === 1
        ? { status: 409, data: { error: "The upload of 'a.bin' can't continue at byte 10." } }
        : { status: 200, data: { message: "Part of the file received." } },
    );

    const result = await FileService.Upload(formWith(fileOfSize(25, "a.bin"), fileOfSize(5, "b.bin")), "Videos");

    expect(result).toBe("Error during the upload of a.bin!");
    expect(requests).toHaveLength(2);
  });

  it("stops when the backend doesn't answer", async () => {
    answer(() => "no response");

    const result = await FileService.Upload(formWith(fileOfSize(5, "a.bin")), "Videos");

    expect(result).toBe("Error during the upload of a.bin!");
    expect(requests).toHaveLength(1);
  });

  // An empty file has no chunks, but the backend still has to create it
  it("sends an empty file once", async () => {
    answerEveryRequestWith(200, { message: "File uploaded." });

    await FileService.Upload(formWith(fileOfSize(0, "empty.txt")), "Videos");

    expect(requests.map(sent)).toEqual([{ offset: "0", totalSize: "0", fileName: "empty.txt", chunkSize: 0 }]);
  });

  it("sends nothing without a file", async () => {
    answerEveryRequestWith(200, {});
    const form = new FormData();
    form.append("comment", "not a file");

    expect(await FileService.Upload(form, "Videos")).toBeUndefined();
    expect(requests).toHaveLength(0);
  });
});
