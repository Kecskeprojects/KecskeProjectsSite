import { describe, expect, it } from "vitest";
import FileDirectoryData from "../../src/models/FileDirectoryData";

describe("constructor", () => {
  it("copies the backend's camelCase fields", () => {
    const fileDirectory = new FileDirectoryData({
      name: "2024",
      createdAtUtc: "2026-11-27T12:00:00Z",
      subPath: "Videos/2024",
    });

    expect(fileDirectory.Name).toBe("2024");
    expect(fileDirectory.CreatedAtUtc).toBeInstanceOf(Date);
    expect(fileDirectory.CreatedAtUtc.getTime()).toBe(Date.UTC(2026, 10, 27, 12, 0, 0));
    expect(fileDirectory.SubPath).toBe("Videos/2024");
  });
});
