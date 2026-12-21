import { describe, expect, it } from "vitest";
import FileDirectoryData from "../../../src/models/FileDirectoryData";
import ConvertTools from "../../../src/tools/services/ConvertTools";
import { fileDirectory } from "../../common/Library";

describe("ConvertListToType", () => {
  it("builds one model from each item of the backend's list", () => {
    const fileDirectories = ConvertTools.ConvertListToType(FileDirectoryData, [fileDirectory("Music"), fileDirectory("Videos")]);

    expect(fileDirectories.every((item) => item instanceof FileDirectoryData)).toBe(true);
    expect(fileDirectories.map((item) => item.Name)).toEqual(["Music", "Videos"]);
  });

  // A failed request leaves the response's content empty, and nothing checks the backend's JSON against its type: as
  // never stands for an answer that isn't what the type says
  it.each([undefined, null, {}, "not a list"])("returns an empty list for %j", (rawList) => {
    expect(ConvertTools.ConvertListToType(FileDirectoryData, rawList as never)).toEqual([]);
  });
});
