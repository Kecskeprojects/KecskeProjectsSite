import { describe, expect, it } from "vitest";
import BackendServiceTools from "../../../src/tools/services/BackendServiceTools";

describe("BuildQuery", () => {
  it("returns nothing without query items", () => {
    expect(BackendServiceTools.BuildQuery()).toBe("");
    expect(BackendServiceTools.BuildQuery({})).toBe("");
  });

  // Every upload chunk sends offset=0 first, and the backend reads false as a real value
  it("keeps 0 and false", () => {
    expect(BackendServiceTools.BuildQuery({ offset: 0, totalSize: 13 })).toBe(
      "?offset=0&totalSize=13",
    );
    expect(BackendServiceTools.BuildQuery({ isNew: false })).toBe("?isNew=false");
  });

  it("leaves out missing and empty values and functions", () => {
    expect(
      BackendServiceTools.BuildQuery({
        missing: undefined,
        empty: null,
        blank: "",
        callback: () => 1,
        kept: 1,
      }),
    ).toBe("?kept=1");
    expect(BackendServiceTools.BuildQuery({ missing: undefined })).toBe("");
  });

  it("encodes strings and objects", () => {
    expect(BackendServiceTools.BuildQuery({ name: "a b&c=d" })).toBe(
      "?name=a%20b%26c%3Dd",
    );
    expect(BackendServiceTools.BuildQuery({ filter: { x: 1 } })).toBe(
      `?filter=${encodeURIComponent('{"x":1}')}`,
    );
  });
});

describe("BuildWithTargetPath", () => {
  it("returns the action alone without a target path", () => {
    expect(BackendServiceTools.BuildWithTargetPath("/File/GetFileList")).toBe(
      "/File/GetFileList",
    );
    expect(BackendServiceTools.BuildWithTargetPath("/File/GetFileList", "")).toBe(
      "/File/GetFileList",
    );
  });

  it("appends each file directory, encoded, and drops empty segments", () => {
    expect(
      BackendServiceTools.BuildWithTargetPath("/File/GetFileList", "/Videók//a b&c/"),
    ).toBe("/File/GetFileList/Vide%C3%B3k/a%20b%26c");
  });

  it("appends the identifier after the file directories", () => {
    expect(
      BackendServiceTools.BuildWithTargetPath("/File/GetSingle", "Videos/2024", "abc123"),
    ).toBe("/File/GetSingle/Videos/2024/abc123");
  });
});
