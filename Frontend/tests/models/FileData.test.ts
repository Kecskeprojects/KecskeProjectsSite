import { describe, expect, it } from "vitest";
import FileTypeEnum from "../../src/enum/FileTypeEnum";
import type IFileDataJson from "../../src/interface/IFileDataJson";
import FileData from "../../src/models/FileData";

// A file as the backend sends it, with the given fields replaced
function fileJson(fields: Partial<IFileDataJson>): IFileDataJson {
  return {
    name: "a.txt",
    extension: ".txt",
    sizeInMb: 0,
    sizeInGb: 0,
    createdAtUtc: "2026-11-27T12:00:00Z",
    identifier: "abc123",
    subPath: "Videos",
    ...fields,
  };
}

function fileWithExtension(extension: string): FileData {
  return new FileData(fileJson({ name: `a${extension}`, extension: extension }));
}

describe("constructor", () => {
  it("copies the backend's camelCase fields", () => {
    const file = new FileData({
      name: "a.mp4",
      extension: ".mp4",
      sizeInMb: 1.5,
      sizeInGb: 0.001,
      createdAtUtc: "2026-11-27T12:00:00Z",
      identifier: "abc123",
      subPath: "Videos/2024",
    });

    expect(file.Name).toBe("a.mp4");
    expect(file.Extension).toBe(".mp4");
    expect(file.SizeInMb).toBe(1.5);
    expect(file.SizeInGb).toBe(0.001);
    expect(file.Identifier).toBe("abc123");
    expect(file.SubPath).toBe("Videos/2024");
  });

  it("turns the creation time into a Date in UTC", () => {
    const file = new FileData(fileJson({ createdAtUtc: "2026-11-27T12:00:00Z" }));

    expect(file.CreatedAtUtc).toBeInstanceOf(Date);
    expect(file.CreatedAtUtc.getTime()).toBe(Date.UTC(2026, 10, 27, 12, 0, 0));
  });

  // The type decides how the file browser shows the file
  it.each([
    [".mp4", FileTypeEnum.Video],
    [".mkv", FileTypeEnum.Video],
    [".png", FileTypeEnum.Image],
    [".jpg", FileTypeEnum.Image],
    [".txt", FileTypeEnum.Other],
    [".zip", FileTypeEnum.Unknown],
    ["", FileTypeEnum.Unknown],
  ])("gives a %j file the type %s", (extension, expectedType) => {
    expect(fileWithExtension(extension).Type).toBe(expectedType);
  });

  // Phones and cameras often name files in upper case
  it.each([
    [".MP4", FileTypeEnum.Video],
    [".Mkv", FileTypeEnum.Video],
    [".JPG", FileTypeEnum.Image],
    [".PNG", FileTypeEnum.Image],
    [".TXT", FileTypeEnum.Other],
  ])("matches %j in any case", (extension, expectedType) => {
    const file = fileWithExtension(extension);

    expect(file.Type).toBe(expectedType);
    expect(file.Extension).toBe(extension);
  });

  it("gives a file without an extension the type Unknown", () => {
    expect(new FileData(fileJson({ name: "README", extension: "" })).Type).toBe(FileTypeEnum.Unknown);
  });

  // The backend declares both nullable (string?), though it fills them for every file
  it("reads a null extension and sub path as empty", () => {
    const file = new FileData(fileJson({ extension: null, subPath: null }));

    expect(file.Extension).toBe("");
    expect(file.SubPath).toBe("");
    expect(file.Type).toBe(FileTypeEnum.Unknown);
  });
});
