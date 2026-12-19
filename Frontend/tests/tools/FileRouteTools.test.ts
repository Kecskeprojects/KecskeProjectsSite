import { describe, expect, it } from "vitest";
import FileRouteTools from "../../src/tools/FileRouteTools";

describe("getFolderPath", () => {
  it.each([
    ["/files/Videos", "Videos"],
    ["/files/Videos/2024/", "Videos/2024"],
    ["/files/Vide%C3%B3k/Summer%202024", "Videók/Summer 2024"],
    ["/files/100%25", "100%"],
  ])("reads the folder of %s", (address, folderPath) => {
    expect(FileRouteTools.getFolderPath(address)).toBe(folderPath);
  });

  it.each(["/", "/files", "/files/", "/security", "/filesystem/Videos"])("finds no folder in %s", (address) => {
    expect(FileRouteTools.getFolderPath(address)).toBeUndefined();
  });

  // decodeURIComponent throws for it, which would take the whole page down
  it("keeps a % that encodes nothing", () => {
    expect(FileRouteTools.getFolderPath("/files/100%/Summer%202024")).toBe("100%/Summer 2024");
  });
});

describe("getAddress", () => {
  it.each(["Videos", "Videók/Summer 2024", "Who?/#1/100%"])("gives %s an address that leads back to it", (folderPath) => {
    const address = FileRouteTools.getAddress(folderPath);

    expect(new URL(address, "https://example.com").pathname).toBe(address);
    expect(FileRouteTools.getFolderPath(address)).toBe(folderPath);
  });
});

describe("isOnCurrentPath", () => {
  it("holds for the current folder and the ones above it", () => {
    expect(FileRouteTools.isOnCurrentPath("Videos/2024", "Videos/2024")).toBe(true);
    expect(FileRouteTools.isOnCurrentPath("Videos", "Videos/2024")).toBe(true);
  });

  it("doesn't hold for other folders, one whose name only starts the same included", () => {
    expect(FileRouteTools.isOnCurrentPath("Videos/20", "Videos/2024")).toBe(false);
    expect(FileRouteTools.isOnCurrentPath("Videos/2024/Summer", "Videos/2024")).toBe(false);
    expect(FileRouteTools.isOnCurrentPath("Videos", undefined)).toBe(false);
  });
});
