import { describe, expect, it } from "vitest";
import FormatTools from "../../src/tools/FormatTools";

describe("size", () => {
  it.each([
    [0, "0 B"],
    [1023, "1023 B"],
    [1024, "1.0 KB"],
    [1536, "1.5 KB"],
    [99.9 * 1024, "99.9 KB"],
    [100 * 1024, "100 KB"],
    [3.25 * 1024 ** 3, "3.3 GB"],
    [5000 * 1024 ** 4, "5000 TB"],
  ])("gives %d bytes as %s", (bytes, text) => {
    expect(FormatTools.size(bytes)).toBe(text);
  });

  // Not "1024 KB": rounding can reach the next unit
  it("goes on to the next unit when rounding gets there", () => {
    expect(FormatTools.size(1024 ** 2 - 1)).toBe("1.0 MB");
    expect(FormatTools.size(99.96 * 1024)).toBe("100 KB");
  });
});

describe("length", () => {
  it.each([
    [0, "0:00"],
    [7.4, "0:07"],
    [59.6, "1:00"],
    [247, "4:07"],
    [3599.4, "59:59"],
    [3600, "1:00:00"],
    [6125, "1:42:05"],
    [36000, "10:00:00"],
  ])("gives %d seconds as %s", (seconds, text) => {
    expect(FormatTools.length(seconds)).toBe(text);
  });
});

it("gives a picture's size in pixels", () => {
  expect(FormatTools.pictureSize(4032, 3024)).toBe("4032 × 3024");
});

// Dates show in the device's time zone, so these are made in it as well
describe("date and dateTime", () => {
  const afternoon = new Date(2024, 2, 5, 14, 5);

  it("write the month in English", () => {
    expect(FormatTools.date(afternoon)).toBe("5 Mar 2024");
    expect(FormatTools.dateTime(afternoon)).toBe("5 Mar 2024, 14:05");
  });
});

describe("itemCount", () => {
  it.each([
    [0, "0 items"],
    [1, "1 item"],
    [1284, "1,284 items"],
  ])("gives %d as %s", (count, text) => {
    expect(FormatTools.itemCount(count)).toBe(text);
  });
});

describe("fileCount", () => {
  it("is of files", () => {
    expect([1, 1284].map((count) => FormatTools.fileCount(count))).toEqual(["1 file", "1,284 files"]);
  });
});

describe("share", () => {
  it.each([
    [1, 3, "33%"],
    [999, 1000, "99%"],
    [1000, 1000, "100%"],
    [0, 0, "0%"],
  ])("gives %d of %d as %s", (part, whole, text) => {
    expect(FormatTools.share(part, whole)).toBe(text);
  });
});
