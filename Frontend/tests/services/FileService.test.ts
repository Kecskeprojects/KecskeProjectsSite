import { afterEach, describe, expect, it, vi } from "vitest";
import FileService from "../../src/services/FileService";
import EnvironmentTools from "../../src/tools/EnvironmentTools";

describe("GetSingleFileEndpoint", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  // The download and video URL: the folders, then the file's identifier, without a double slash after the action
  it("builds the backend URL of the file", () => {
    vi.spyOn(EnvironmentTools, "getBackendRoute").mockReturnValue("https://example.com/api");

    expect(FileService.GetSingleFileEndpoint("Videos/2024", "abc123")).toBe(
      "https://example.com/api/File/GetSingle/Videos/2024/abc123",
    );
  });

  it("needs an identifier", () => {
    expect(() => FileService.GetSingleFileEndpoint("Videos", undefined)).toThrow();
  });
});
