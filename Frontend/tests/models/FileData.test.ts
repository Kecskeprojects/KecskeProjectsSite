import { describe, expect, it } from "vitest";
import FileTypeEnum from "../../src/enum/FileTypeEnum";
import FileData from "../../src/models/FileData";

function fileWithExtension(extension: string): FileData {
  return new FileData({ name: `a${extension}`, extension: extension });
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
    expect(file.CreatedAtUtc).toBe("2026-11-27T12:00:00Z");
    expect(file.Identifier).toBe("abc123");
    expect(file.SubPath).toBe("Videos/2024");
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
});
