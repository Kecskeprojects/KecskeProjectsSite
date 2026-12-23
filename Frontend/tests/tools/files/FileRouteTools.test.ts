import { describe, expect, it } from "vitest";
import FileRouteTools from "../../../src/tools/files/FileRouteTools";
import { backendUrl, setUpFakeBackend } from "../../common/FakeBackend";

setUpFakeBackend();

describe("getFileDirectoryPath", () => {
  it.each([
    ["/files/Videos", "Videos"],
    ["/files/Videos/2024/", "Videos/2024"],
    ["/files/Vide%C3%B3k/Summer%202024", "Videók/Summer 2024"],
    ["/files/100%25", "100%"],
  ])("reads the file directory of %s", (address, fileDirectoryPath) => {
    expect(FileRouteTools.getFileDirectoryPath(address)).toBe(fileDirectoryPath);
  });

  it.each(["/", "/files", "/files/", "/security", "/filesystem/Videos"])("finds no file directory in %s", (address) => {
    expect(FileRouteTools.getFileDirectoryPath(address)).toBeUndefined();
  });

  // decodeURIComponent throws for it, which would take the whole page down
  it("keeps a % that encodes nothing", () => {
    expect(FileRouteTools.getFileDirectoryPath("/files/100%/Summer%202024")).toBe("100%/Summer 2024");
  });
});

describe("getName and getParentPath", () => {
  it.each([
    ["Videos/2024/Summer", "Summer", "Videos/2024"],
    ["Videos", "Videos", ""],
  ])("split %s", (path, name, parentPath) => {
    expect(FileRouteTools.getName(path)).toBe(name);
    expect(FileRouteTools.getParentPath(path)).toBe(parentPath);
  });
});

describe("getPageAddress", () => {
  it.each(["Videos", "Videók/Summer 2024", "Who?/#1/100%"])("gives %s an address that leads back to it", (fileDirectoryPath) => {
    const address = FileRouteTools.getPageAddress(fileDirectoryPath);

    expect(new URL(address, "https://example.com").pathname).toBe(address);
    expect(FileRouteTools.getFileDirectoryPath(address)).toBe(fileDirectoryPath);
  });
});

describe("getViewerAddress", () => {
  it("gives the file directory's address with the file's name, which can be read back", () => {
    const address = new URL(FileRouteTools.getViewerAddress("Videos/Summer 2024", "a+b & c #1.mp4"), "https://example.com");

    expect(FileRouteTools.getFileDirectoryPath(address.pathname)).toBe("Videos/Summer 2024");
    expect([...address.searchParams]).toEqual([["file", "a+b & c #1.mp4"]]);
  });
});

describe("getBackendFileAddress", () => {
  // The name goes into the query, encoded, as it can hold what means something else in an address
  it("gives the file's address on the backend", () => {
    expect(FileRouteTools.getBackendFileAddress("Videos/Summer 2024", "a+b & c #1.mp4")).toBe(
      `${backendUrl}/File/GetSingle/Videos/Summer%202024?fileName=a%2Bb%20%26%20c%20%231.mp4`,
    );
  });
});

describe("getBackendThumbnailAddress", () => {
  it("gives the address of the file's thumbnail on the backend", () => {
    expect(FileRouteTools.getBackendThumbnailAddress("Videos/Summer 2024", "trip.mp4")).toBe(
      `${backendUrl}/File/GetThumbnail/Videos/Summer%202024?fileName=trip.mp4`,
    );
  });
});

describe("isOnCurrentPath", () => {
  it("holds for the current file directory and the ones above it", () => {
    expect(FileRouteTools.isOnCurrentPath("Videos/2024", "Videos/2024")).toBe(true);
    expect(FileRouteTools.isOnCurrentPath("Videos", "Videos/2024")).toBe(true);
  });

  it("doesn't hold for other file directories, one whose name only starts the same included", () => {
    expect(FileRouteTools.isOnCurrentPath("Videos/20", "Videos/2024")).toBe(false);
    expect(FileRouteTools.isOnCurrentPath("Videos/2024/Summer", "Videos/2024")).toBe(false);
    expect(FileRouteTools.isOnCurrentPath("Videos", undefined)).toBe(false);
  });
});
