import { describe, expect, it } from "vitest";
import FormatTools from "../../src/tools/FormatTools";

describe("formatSize", () => {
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
    expect(FormatTools.formatSize(bytes)).toBe(text);
  });

  // Not "1024 KB": rounding can reach the next unit
  it("goes on to the next unit when rounding gets there", () => {
    expect(FormatTools.formatSize(1024 ** 2 - 1)).toBe("1.0 MB");
    expect(FormatTools.formatSize(99.96 * 1024)).toBe("100 KB");
  });
});

describe("formatLength", () => {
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
    expect(FormatTools.formatLength(seconds)).toBe(text);
  });
});

it("gives a picture's size in pixels", () => {
  expect(FormatTools.formatPictureSize(4032, 3024)).toBe("4032 × 3024");
});

// Dates show in the device's time zone, so these are made in it as well
describe("formatDate and formatDateTime", () => {
  const afternoon = new Date(2024, 2, 5, 14, 5);

  it("write the month in English", () => {
    expect(FormatTools.formatDate(afternoon)).toBe("5 Mar 2024");
    expect(FormatTools.formatDateTime(afternoon)).toBe("5 Mar 2024, 14:05");
  });
});

describe("formatItemCount", () => {
  it.each([
    [0, "0 items"],
    [1, "1 item"],
    [1284, "1,284 items"],
  ])("gives %d as %s", (count, text) => {
    expect(FormatTools.formatItemCount(count)).toBe(text);
  });
});

describe("formatFileCount", () => {
  it("is of files", () => {
    expect([1, 1284].map((count) => FormatTools.formatFileCount(count))).toEqual(["1 file", "1,284 files"]);
  });
});

describe("formatPercent", () => {
  it.each([
    [0.0528, "5.3%"],
    [-0.583, "-58.3%"],
    [-0.0001, "0.0%"],
  ])("writes %d as %s", (fraction, text) => {
    expect(FormatTools.formatPercent(fraction)).toBe(text);
  });
});

describe("formatRatio", () => {
  it.each([
    [0.456, "0.46"],
    [-1.2, "-1.20"],
    [-0.001, "0.00"],
  ])("writes %d as %s", (ratio, text) => {
    expect(FormatTools.formatRatio(ratio)).toBe(text);
  });
});

describe("formatShare", () => {
  it.each([
    [1, 3, "33%"],
    [999, 1000, "99%"],
    [1000, 1000, "100%"],
    [0, 0, "0%"],
  ])("gives %d of %d as %s", (part, whole, text) => {
    expect(FormatTools.formatShare(part, whole)).toBe(text);
  });
});
