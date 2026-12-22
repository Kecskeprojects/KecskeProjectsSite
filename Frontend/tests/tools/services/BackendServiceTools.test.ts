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

  it("leaves out missing and empty values", () => {
    expect(BackendServiceTools.BuildQuery({ missing: undefined, blank: "", kept: 1 })).toBe("?kept=1");
    expect(BackendServiceTools.BuildQuery({ missing: undefined })).toBe("");
  });

  it("encodes the values", () => {
    expect(BackendServiceTools.BuildQuery({ name: "a b&c=d" })).toBe(
      "?name=a%20b%26c%3Dd",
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
});
