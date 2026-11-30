import { describe, expect, it } from "vitest";
import DirectoryData from "../../src/models/DirectoryData";
import ConvertTools from "../../src/tools/ConvertTools";

describe("ConvertListToType", () => {
  it("builds one model from each item of the backend's list", () => {
    const folders = ConvertTools.ConvertListToType(DirectoryData, [
      { name: "2024", createdAtUtc: "2024-01-01T00:00:00Z", subPath: "Videos/2024" },
      { name: "2025", createdAtUtc: "2025-01-01T00:00:00Z", subPath: "Videos/2025" },
    ]);

    expect(folders.every((folder) => folder instanceof DirectoryData)).toBe(true);
    expect(folders.map((folder) => folder.SubPath)).toEqual(["Videos/2024", "Videos/2025"]);
  });

  // A failed request leaves the response's content empty, and nothing checks the backend's JSON against its type: as
  // never stands for an answer that isn't what the type says
  it.each([undefined, null, {}, "not a list"])("returns an empty list for %j", (rawList) => {
    expect(ConvertTools.ConvertListToType(DirectoryData, rawList as never)).toEqual([]);
  });
});
