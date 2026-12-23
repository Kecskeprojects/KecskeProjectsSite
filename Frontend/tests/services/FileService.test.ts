import type { AxiosProgressEvent, InternalAxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Constants from "../../src/enum/Constants";
import FileData from "../../src/models/FileData";
import FileDirectoryData from "../../src/models/FileDirectoryData";
import BaseService from "../../src/services/BaseService";
import FileService from "../../src/services/FileService";
import EnvironmentTools from "../../src/tools/EnvironmentTools";
import FileTools from "../../src/tools/files/FileTools";
import LogTools from "../../src/tools/LogTools";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { answerLibrary, category, file, fileDirectory, requestedFileLists, requestedFileDirectoryLists } from "../common/Library";
import { catchNotifications } from "../common/Notifications";
import { fileOfSize } from "../common/Uploads";
import { answer, answerEveryRequestWith, requests, type Answer } from "../mocks/AxiosMock";

// The chunk size comes from VITE_MAX_FILE_UPLOAD_SIZE_IN_GB; 10 bytes keeps the files small
const chunkSizeInBytes = 10;

setUpFakeBackend();

beforeEach(() => {
  vi.spyOn(EnvironmentTools, "getFileSizeLimit").mockReturnValue(chunkSizeInBytes / FileTools.getGBInBytes(1));
  catchNotifications();
});

// What each request sent: the query and the size of the chunk
function sent(config: InternalAxiosRequestConfig) {
  const query = new URL(config.url ?? "").searchParams;
  return {
    offset: query.get("offset"),
    totalSize: query.get("totalSize"),
    fileName: query.get("fileName"),
    chunkSize: (config.data as Blob).size,
  };
}

describe("GetCategories", () => {
  it("lists the categories by name", async () => {
    answerLibrary([category("Zene", 3), category("Videók"), category("Áprilisi képek")]);

    const categories = await FileService.GetCategories();

    expect(requests.map((request) => request.url)).toEqual([`${backendUrl}/File/GetCategories`]);
    expect(categories?.map((x) => x.Name)).toEqual(["Áprilisi képek", "Videók", "Zene"]);
    expect(categories?.[2]).toEqual(new FileDirectoryData(category("Zene", 3)));
  });

  // An empty list would say that nothing is shared
  it("gives nothing when the request fails", async () => {
    answerEveryRequestWith(500, { error: "An unexpected error occurred." });

    expect(await FileService.GetCategories()).toBeUndefined();
  });
});

describe("GetTextStart", () => {
  it("asks for the first part of the file only", async () => {
    answerEveryRequestWith(206, new TextEncoder().encode("Szöveg").buffer);

    expect(await FileService.GetTextStart(new FileData(file("Videók/2024", "a+b.txt")))).toBe("Szöveg");

    expect(requests.map((request) => request.url)).toEqual([`${backendUrl}/File/GetSingle/Vide%C3%B3k/2024?fileName=a%2Bb.txt`]);
    expect(requests[0].headers.get("Range")).toBe("bytes=0-65535");
    expect(requests[0].withCredentials).toBe(true);
    expect(requests[0].responseType).toBe("arraybuffer");
  });

  // Asking for the first byte of an empty file is an error
  it("asks for nothing when the file is empty", async () => {
    answerEveryRequestWith(416);

    expect(await FileService.GetTextStart(new FileData(file("Music", "a.txt", 0)))).toBe("");
    expect(requests).toEqual([]);
  });

  it("gives nothing when the request fails", async () => {
    answerEveryRequestWith(404, new ArrayBuffer(4));

    expect(await FileService.GetTextStart(new FileData(file("Music", "a.txt")))).toBeUndefined();
  });
});

describe("GetFileDirectories and GetFiles", () => {
  it("ask for what is in the file directory, and build the models", async () => {
    const path = "Videók/2024";
    answerLibrary([], { [path]: ["Summer", file(path, "a.mp4"), file(path, "b.mp4")] });

    expect(await FileService.GetFileDirectories(path)).toEqual([new FileDirectoryData(fileDirectory("Videók/2024/Summer"))]);
    expect(await FileService.GetFiles(path)).toEqual([file(path, "a.mp4"), file(path, "b.mp4")].map((x) => new FileData(x)));
    expect([requestedFileDirectoryLists(), requestedFileLists()]).toEqual([[path], [path]]);
  });

  // The page and the sidebar ask for them at the same time
  it("share one request for the file directories while it is on its way", async () => {
    answerLibrary([], { Videos: ["2024"] });

    const [forThePage, forTheSidebar] = await Promise.all([FileService.GetFileDirectories("Videos"), FileService.GetFileDirectories("Videos")]);

    expect(forThePage).toHaveLength(1);
    expect(forTheSidebar).toEqual(forThePage);
    expect(requestedFileDirectoryLists()).toEqual(["Videos"]);

    await FileService.GetFileDirectories("Videos");
    expect(requestedFileDirectoryLists()).toEqual(["Videos", "Videos"]);
  });

  // An empty list would say that the file directory is empty
  it("give nothing when the backend refuses", async () => {
    answerEveryRequestWith(404, { error: "This file or directory does not exist, or you have no access to it." });

    expect(await FileService.GetFileDirectories("Videos")).toBeUndefined();
    expect(await FileService.GetFiles("Videos")).toBeUndefined();
  });
});

// Each chunk says where it starts and how big the whole file is, so the backend can tell when one before it is missing
describe("Upload", () => {
  const onProgress = vi.fn();
  const received: Answer = { status: 200, data: { message: "Part of the file received." } };

  // The waiting before another try passes at once
  beforeEach(() => {
    onProgress.mockReset();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function upload(file: File, signal = new AbortController().signal): Promise<boolean> {
    const result = FileService.Upload(file, "Videos", onProgress, signal);
    await vi.runAllTimersAsync();
    return result;
  }

  // As a form, which axios calls a body without a type, the backend would read the chunk itself and save nothing
  it("sends a small file in one request, as plain bytes", async () => {
    answerEveryRequestWith(200, { message: "File uploaded." });

    expect(await upload(fileOfSize(5, "a+b.bin"))).toBe(true);

    expect(requests.map((request) => request.url)).toEqual([
      `${backendUrl}/File/Upload/Videos?fileName=a%2Bb.bin&offset=0&totalSize=5`,
    ]);
    expect(requests[0].headers.getContentType()).toBe("application/octet-stream");
    expect(sent(requests[0])).toEqual({ offset: "0", totalSize: "5", fileName: "a+b.bin", chunkSize: 5 });
  });

  it("sends a larger file in chunks, each starting where the previous one ended", async () => {
    answer(() => received);

    await upload(fileOfSize(25, "a.bin"));

    expect(requests.map(sent)).toEqual([
      { offset: "0", totalSize: "25", fileName: "a.bin", chunkSize: 10 },
      { offset: "10", totalSize: "25", fileName: "a.bin", chunkSize: 10 },
      { offset: "20", totalSize: "25", fileName: "a.bin", chunkSize: 5 },
    ]);
  });

  it("sends no empty chunk after a file that fills its last one", async () => {
    answer(() => received);

    await upload(fileOfSize(20, "a.bin"));

    expect(requests.map((request) => sent(request).chunkSize)).toEqual([10, 10]);
  });

  // An empty file has no chunks, but the backend still has to create it
  it("sends an empty file once", async () => {
    answerEveryRequestWith(200, { message: "File uploaded." });

    await upload(fileOfSize(0, "empty.txt"));

    expect(requests.map(sent)).toEqual([{ offset: "0", totalSize: "0", fileName: "empty.txt", chunkSize: 0 }]);
  });

  it("tells how much of the file is sent", async () => {
    answer((config) => {
      [4, 5].forEach((loaded) => config.onUploadProgress?.({ loaded } as AxiosProgressEvent));
      return received;
    });

    await upload(fileOfSize(15, "a.bin"));

    expect(onProgress.mock.calls.flat()).toEqual([4, 5, 14, 15]);
  });

  it("sends a chunk again when the server doesn't answer", async () => {
    answer((_, index) => (index === 1 || index === 2 ? "no response" : received));

    expect(await upload(fileOfSize(25, "a.bin"))).toBe(true);

    expect(requests.map((request) => sent(request).offset)).toEqual(["0", "10", "10", "10", "20"]);
  });

  it("gives up after a few tries", async () => {
    answer(() => "no response");

    expect(await upload(fileOfSize(25, "a.bin"))).toBe(false);

    expect(requests).toHaveLength(1 + Constants.UploadRetryDelaysInMs.length);
    expect(LogTools.setErrorNotification).toHaveBeenLastCalledWith(BaseService.NoResponseError);
  });

  // IIS answers with a page of its own when a request is larger than it allows
  it.each<[string, Answer, string]>([
    ["the backend refuses", { status: 409, data: { error: "'a.bin' can't be saved here." } }, "'a.bin' can't be saved here."],
    ["IIS refuses", { status: 413, data: "<html></html>" }, "a.bin couldn't be uploaded."],
  ])("doesn't send again what %s, and shows one message", async (_, refusal, message) => {
    answer((_, index) => (index === 1 ? refusal : received));

    expect(await upload(fileOfSize(25, "a.bin"))).toBe(false);

    expect(requests).toHaveLength(2);
    expect(LogTools.setErrorNotification).toHaveBeenCalledExactlyOnceWith(message);
  });

  it("stops trying when it is cancelled", async () => {
    const controller = new AbortController();
    answer(() => "no response");
    const result = FileService.Upload(fileOfSize(5, "a.bin"), "Videos", onProgress, controller.signal);
    await vi.advanceTimersByTimeAsync(10);

    controller.abort();
    await vi.advanceTimersByTimeAsync(10);

    expect(await result).toBe(false);
    expect(requests).toHaveLength(1);
  });
});
