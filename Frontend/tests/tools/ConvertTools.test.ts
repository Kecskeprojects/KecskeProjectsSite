import { describe, expect, it } from "vitest";
import FileDirectoryData from "../../src/models/FileDirectoryData";
import ConvertTools from "../../src/tools/ConvertTools";

describe("ConvertListToType", () => {
  it("builds one model from each item of the backend's list", () => {
    const fileDirectories = ConvertTools.ConvertListToType(FileDirectoryData, [
      { name: "2024", createdAtUtc: "2024-01-01T00:00:00Z", subPath: "Videos/2024" },
      { name: "2025", createdAtUtc: "2025-01-01T00:00:00Z", subPath: "Videos/2025" },
    ]);

    expect(fileDirectories.every((fileDirectory) => fileDirectory instanceof FileDirectoryData)).toBe(true);
    expect(fileDirectories.map((fileDirectory) => fileDirectory.SubPath)).toEqual(["Videos/2024", "Videos/2025"]);
  });

  // A failed request leaves the response's content empty, and nothing checks the backend's JSON against its type: as
  // never stands for an answer that isn't what the type says
  it.each([undefined, null, {}, "not a list"])("returns an empty list for %j", (rawList) => {
    expect(ConvertTools.ConvertListToType(FileDirectoryData, rawList as never)).toEqual([]);
  });
});
