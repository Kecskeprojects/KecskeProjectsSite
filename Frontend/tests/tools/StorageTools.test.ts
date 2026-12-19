// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StorageTools from "../../src/tools/StorageTools";

beforeEach(() => localStorage.clear());

afterEach(() => {
  vi.restoreAllMocks();
});

describe("StorageTools", () => {
  it("reads back what was saved, and nothing for anything else", () => {
    StorageTools.save("color", "blue");

    expect(StorageTools.read("color")).toBe("blue");
    expect(StorageTools.read("size")).toBeNull();
  });

  it("remembers nothing, without an error, in a browser that blocks storage", () => {
    const blocked = () => {
      throw new DOMException("Blocked", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);

    StorageTools.save("color", "blue");
    expect(StorageTools.read("color")).toBeNull();
  });
});
