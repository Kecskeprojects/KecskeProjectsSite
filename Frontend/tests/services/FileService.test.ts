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

  // An empty list would say that the file directory is empty
  it("give nothing when the backend refuses", async () => {
    answerEveryRequestWith(404, { error: "This file or directory does not exist, or you have no access to it." });

    expect(await FileService.GetFileDirectories("Videos")).toBeUndefined();
    expect(await FileService.GetFiles("Videos")).toBeUndefined();
  });
});

// Each chunk says where it starts and how big the whole file is, so the backend appends it only right after the previous one
describe("Upload", () => {
  const onProgress = vi.fn();
  const tries = 1 + Constants.UploadRetryDelaysInMs.length;

  // The waiting before another try passes at once
  beforeEach(() => {
    onProgress.mockReset();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function upload(file: File, signal = new AbortController().signal): Promise<string | undefined> {
    const result = FileService.Upload(file, "Videos", onProgress, signal);
    await vi.runAllTimersAsync();
    return result;
  }

  it("sends a small file in one request, with its name before the file part", async () => {
    answerEveryRequestWith(200, { message: "File uploaded." });

    expect(await upload(fileOfSize(5, "a.bin"))).toBeUndefined();

    expect(requests.map((request) => request.url)).toEqual([
      `${backendUrl}/File/Upload/Videos?offset=0&totalSize=5`,
    ]);
    expect([...(requests[0].data as FormData).keys()]).toEqual(["fileName", "file"]);
    expect(sent(requests[0])).toEqual({ offset: "0", totalSize: "5", fileName: "a.bin", chunkSize: 5 });
  });

  it("sends a larger file in chunks, each starting where the previous one ended", async () => {
    answerEveryRequestWith(200, { message: "Part of the file received." });

    await upload(fileOfSize(25, "a.bin"));

    expect(requests.map(sent)).toEqual([
      { offset: "0", totalSize: "25", fileName: "a.bin", chunkSize: 10 },
      { offset: "10", totalSize: "25", fileName: "a.bin", chunkSize: 10 },
      { offset: "20", totalSize: "25", fileName: "a.bin", chunkSize: 5 },
    ]);
  });

  // An empty file has no chunks, but the backend still has to create it
  it("sends an empty file once", async () => {
    answerEveryRequestWith(200, { message: "File uploaded." });

    await upload(fileOfSize(0, "empty.txt"));

    expect(requests.map(sent)).toEqual([{ offset: "0", totalSize: "0", fileName: "empty.txt", chunkSize: 0 }]);
  });

  // A request is larger than the chunk in it
  it("tells how much of the file is sent, and never more than there is", async () => {
    answer((config) => {
      [4, 999].forEach((loaded) => config.onUploadProgress?.({ loaded } as AxiosProgressEvent));
      return { status: 200, data: {} };
    });

    await upload(fileOfSize(15, "a.bin"));

    expect(onProgress.mock.calls.flat()).toEqual([4, 10, 10, 14, 15, 15]);
  });

  it("sends a chunk again when the server doesn't answer or has an error of its own", async () => {
    const answers: Array<Answer> = [{ status: 200 }, "no response", { status: 500 }, { status: 200 }, { status: 200 }];
    answer((_, index) => answers[index]);

    expect(await upload(fileOfSize(25, "a.bin"))).toBeUndefined();

    expect(requests.map((request) => sent(request).offset)).toEqual(["0", "10", "10", "10", "20"]);
    expect(LogTools.setErrorNotification).not.toHaveBeenCalled();
  });

  // The caller shows it, so there is one message
  it.each<[string, Answer, string]>([
    ["no answer", "no response", BaseService.NoResponseError],
    ["an error", { status: 500, data: { error: "An unexpected error occurred." } }, "An unexpected error occurred."],
  ])("gives up after a few tries that end with %s, and gives the reason without showing it", async (_, answerOfAll, reason) => {
    answer(() => answerOfAll);

    expect(await upload(fileOfSize(25, "a.bin"))).toBe(reason);

    expect(requests).toHaveLength(tries);
    expect(LogTools.setErrorNotification).not.toHaveBeenCalled();
  });

  it("doesn't send again what the backend refuses", async () => {
    answer((_, index) => (index === 1 ? { status: 409, data: { error: "'a.bin' can't be saved here." } } : { status: 200 }));

    expect(await upload(fileOfSize(25, "a.bin"))).toBe("'a.bin' can't be saved here.");

    expect(requests).toHaveLength(2);
  });

  // IIS answers with a page of its own when a request is larger than it allows
  it("doesn't take an error without a reason for a success", async () => {
    answerEveryRequestWith(413, "<html></html>");

    expect(await upload(fileOfSize(5, "a.bin"))).toBe("a.bin couldn't be uploaded.");
  });

  it("stops trying when it is cancelled", async () => {
    const controller = new AbortController();
    answer(() => "no response");
    const result = FileService.Upload(fileOfSize(5, "a.bin"), "Videos", onProgress, controller.signal);
    await vi.advanceTimersByTimeAsync(10);

    controller.abort();
    await vi.advanceTimersByTimeAsync(10);

    await result;
    expect(requests).toHaveLength(1);
  });
});
