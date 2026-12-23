import type { InternalAxiosRequestConfig } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import FileData from "../../src/models/FileData";
import FileDirectoryData from "../../src/models/FileDirectoryData";
import FileService from "../../src/services/FileService";
import EnvironmentTools from "../../src/tools/EnvironmentTools";
import FileTools from "../../src/tools/files/FileTools";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { answerLibrary, category, file, fileDirectory, requestedFileLists, requestedFileDirectoryLists } from "../common/Library";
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
  it("sends a small file in one request, with its name before the file part", async () => {
    answerEveryRequestWith(200, { message: "File uploaded." });

    const result = await FileService.Upload(formWith(fileOfSize(5, "a.bin")), "Videos");

    expect(result?.message).toBe("File uploaded!");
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

    expect(result?.message).toBe("2 files uploaded!");
    expect(requests.map(sent)).toEqual([
      { offset: "0", totalSize: "5", fileName: "a.bin", chunkSize: 5 },
      { offset: "0", totalSize: "15", fileName: "b.bin", chunkSize: 10 },
      { offset: "10", totalSize: "15", fileName: "b.bin", chunkSize: 5 },
    ]);
  });

  it("stops at a refused chunk and names the file", async () => {
    answer((_, index) =>
      index === 1
        ? { status: 409, data: { error: "'a.bin' can't be saved here: its name may be taken, or its upload was interrupted. Try another name, or upload it again." } }
        : { status: 200, data: { message: "Part of the file received." } },
    );

    const result = await FileService.Upload(formWith(fileOfSize(25, "a.bin"), fileOfSize(5, "b.bin")), "Videos");

    expect(result?.error).toBe("Error during the upload of a.bin!");
    expect(requests).toHaveLength(2);
  });

  it("stops when the backend doesn't answer", async () => {
    answer(() => "no response");

    const result = await FileService.Upload(formWith(fileOfSize(5, "a.bin")), "Videos");

    expect(result?.error).toBe("Error during the upload of a.bin!");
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
