import { afterEach, describe, expect, it, vi } from "vitest";
import FileTypeEnum from "../../../src/enum/files/FileTypeEnum";
import EnvironmentTools from "../../../src/tools/EnvironmentTools";
import FileTools from "../../../src/tools/files/FileTools";

// The chunk size comes from VITE_MAX_FILE_UPLOAD_SIZE_IN_GB; 10 bytes keeps the files small
const chunkSizeInBytes = 10;

function fileOfSize(size: number, name = "video.mp4"): File {
  const bytes = Uint8Array.from({ length: size }, (_, index) => index);
  return new File([bytes], name, { type: "video/mp4" });
}

describe("getType", () => {
  it.each([
    [".mp4", FileTypeEnum.Video],
    [".MKV", FileTypeEnum.Video],
    [".JPG", FileTypeEnum.Image],
    [".flac", FileTypeEnum.Audio],
    [".srt", FileTypeEnum.Text],
    [".zip", FileTypeEnum.Other],
    ["", FileTypeEnum.Other],
  ])("takes a file ending in '%s' for %s", (extension, type) => {
    expect(FileTools.getType(extension)).toBe(type);
  });
});

describe("getBlobChunksByLimit", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function useChunkSize(bytes: number) {
    vi.spyOn(EnvironmentTools, "getFileSizeLimit").mockReturnValue(
      bytes / FileTools.getGBInBytes(1),
    );
  }

  it("splits a larger file into chunks of the limit and a remainder", async () => {
    useChunkSize(chunkSizeInBytes);
    const file = fileOfSize(25);

    const chunks = FileTools.getBlobChunksByLimit(file);

    expect(chunks.map((chunk) => chunk.size)).toEqual([10, 10, 5]);
    expect(chunks.every((chunk) => chunk.type === "video/mp4")).toBe(true);
    const joined = new Uint8Array(await new Blob(chunks).arrayBuffer());
    expect(joined).toEqual(new Uint8Array(await file.arrayBuffer()));
  });

  it("makes no empty chunk when the size is a multiple of the limit", () => {
    useChunkSize(chunkSizeInBytes);

    expect(
      FileTools.getBlobChunksByLimit(fileOfSize(20)).map((chunk) => chunk.size),
    ).toEqual([10, 10]);
  });

  it("sends a file up to the limit as it is", () => {
    useChunkSize(chunkSizeInBytes);
    const file = fileOfSize(10);

    expect(FileTools.getBlobChunksByLimit(file)).toEqual([file]);
  });

  // An empty file has no chunks, but the backend still has to create it
  it("sends an empty file once", () => {
    useChunkSize(chunkSizeInBytes);
    const file = fileOfSize(0);

    expect(FileTools.getBlobChunksByLimit(file)).toEqual([file]);
  });
});

describe("getFileData", () => {
  it("returns only the files of the form", () => {
    const first = fileOfSize(1, "a.txt");
    const second = fileOfSize(2, "b.txt");
    const formData = new FormData();
    formData.append("file", first);
    formData.append("comment", "not a file");
    formData.append("file", second);

    const files = FileTools.getFileData(formData) ?? [];

    expect(files.map((file) => file.name)).toEqual(["a.txt", "b.txt"]);
  });
});

describe("getFileUploadData", () => {
  // The backend reads the file name before the file part, so it comes first
  it("puts the file name first and keeps the other fields without the files", () => {
    const file = fileOfSize(1, "a.txt");
    const formData = new FormData();
    formData.append("comment", "kept");
    formData.append("file", file);

    const uploadData = FileTools.getFileUploadData(formData, file);

    expect([...uploadData.entries()]).toEqual([
      ["fileName", "a.txt"],
      ["comment", "kept"],
    ]);
  });
});
