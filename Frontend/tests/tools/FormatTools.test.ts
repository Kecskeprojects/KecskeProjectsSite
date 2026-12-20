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
