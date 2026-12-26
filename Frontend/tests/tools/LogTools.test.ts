import { afterEach, describe, expect, it, vi } from "vitest";
import Constants from "../../src/enum/Constants";
import EnvironmentTools from "../../src/tools/EnvironmentTools";
import LogTools from "../../src/tools/LogTools";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("DebugLog", () => {
  it("writes the header and the message between separators outside production", () => {
    vi.spyOn(EnvironmentTools, "IsProduction").mockReturnValue(false);
    const log = vi.spyOn(console, "log").mockImplementation(() => {});

    LogTools.DebugLog("Header", { value: 1 });

    expect(log.mock.calls).toEqual([[Constants.DebugSeparator], ["Header"], [{ value: 1 }], [Constants.DebugSeparator]]);
  });

  it("writes nothing in production", () => {
    vi.spyOn(EnvironmentTools, "IsProduction").mockReturnValue(true);
    const log = vi.spyOn(console, "log").mockImplementation(() => {});

    LogTools.DebugLog("Header", "message");

    expect(log).not.toHaveBeenCalled();
  });
});

// A .catch gets whatever the promise was rejected with
describe("setCaughtErrorNotification", () => {
  it.each([
    ["an Error's message", new Error("Upload failed."), "Upload failed."],
    ["the general message for anything else", { status: 500 }, Constants.UnexpectedError],
  ])("shows %s", (_, error, expected) => {
    vi.spyOn(LogTools, "DebugLog").mockImplementation(() => {});
    const setErrorNotification = vi.spyOn(LogTools, "setErrorNotification").mockImplementation(() => {});

    LogTools.setCaughtErrorNotification(error);

    expect(setErrorNotification).toHaveBeenCalledWith(expected);
  });

  it("logs the error itself outside production", () => {
    const debugLog = vi.spyOn(LogTools, "DebugLog").mockImplementation(() => {});
    vi.spyOn(LogTools, "setErrorNotification").mockImplementation(() => {});
    const error = { status: 500 };

    LogTools.setCaughtErrorNotification(error);

    expect(debugLog).toHaveBeenCalledWith("[Error] Caught:", error);
  });
});
