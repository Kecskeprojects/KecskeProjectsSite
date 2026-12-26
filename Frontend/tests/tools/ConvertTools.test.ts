import { describe, expect, it } from "vitest";
import FileDirectoryData from "../../src/models/FileDirectoryData";
import ConvertTools from "../../src/tools/ConvertTools";
import { fileDirectory } from "../common/Library";

describe("ConvertListToType", () => {
  it("builds one model from each item of the backend's list", () => {
    const fileDirectories = ConvertTools.ConvertListToType(FileDirectoryData, [fileDirectory("Music"), fileDirectory("Videos")]);

    expect(fileDirectories.every((item) => item instanceof FileDirectoryData)).toBe(true);
    expect(fileDirectories.map((item) => item.Name)).toEqual(["Music", "Videos"]);
  });

  // No answer leaves the response's content undefined, and the backend sends null with an error
  it.each([undefined, null])("returns an empty list for %j", (rawList) => {
    expect(ConvertTools.ConvertListToType(FileDirectoryData, rawList as undefined)).toEqual([]);
  });
});
