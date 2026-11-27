import { describe, expect, it } from "vitest";
import DirectoryData from "../../src/models/DirectoryData";

describe("constructor", () => {
  it("copies the backend's camelCase fields", () => {
    const folder = new DirectoryData({
      name: "2024",
      createdAtUtc: "2026-11-27T12:00:00Z",
      subPath: "Videos/2024",
    });

    expect(folder.Name).toBe("2024");
    expect(folder.CreatedAtUtc).toBe("2026-11-27T12:00:00Z");
    expect(folder.SubPath).toBe("Videos/2024");
  });
});
