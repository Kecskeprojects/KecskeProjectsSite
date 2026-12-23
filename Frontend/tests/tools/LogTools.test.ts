import { afterEach, describe, expect, it, vi } from "vitest";
import Constants from "../../src/enum/Constants";
import NotificationTypeEnum from "../../src/enum/NotificationTypeEnum";
import EnvironmentTools from "../../src/tools/EnvironmentTools";
import LogTools from "../../src/tools/LogTools";
import NotificationStore from "../../src/utilities/NotificationStore";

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

// These only build the message for setNotification
describe("setErrorNotification, setSuccessNotification and setInfoNotification", () => {
  it.each([
    ["setErrorNotification", NotificationTypeEnum.Error],
    ["setSuccessNotification", NotificationTypeEnum.Success],
    ["setInfoNotification", NotificationTypeEnum.Info],
  ] as const)("%s passes the text on with its type", (method, expectedType) => {
    const setNotification = vi.spyOn(LogTools, "setNotification").mockImplementation(() => {});

    LogTools[method]("Something happened.");

    expect(setNotification).toHaveBeenCalledWith({
      message: "Something happened.",
      notificationType: expectedType,
      notificationId: expect.any(Number) as number,
    });
  });
});

// A .catch gets whatever the promise was rejected with
describe("setCaughtErrorNotification", () => {
  it.each([
    ["an Error's message", new Error("Upload failed."), "Upload failed."],
    ["a thrown text as it is", "Upload failed.", "Upload failed."],
    ["the general message for an Error without one", new Error(""), Constants.UnexpectedError],
    ["the general message for an object", { status: 500 }, Constants.UnexpectedError],
    ["the general message for nothing", undefined, Constants.UnexpectedError],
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

// The Notification component shows what waits in the store; tests/utilities/NotificationStore.test.ts covers what it keeps
describe("setNotification", () => {
  it("puts the message in the NotificationStore", () => {
    const message = { message: "Hello", notificationType: NotificationTypeEnum.Info, notificationId: 1 };

    LogTools.setNotification(message);

    expect(NotificationStore.getSnapshot()).toEqual([message]);
    NotificationStore.clear();
  });
});
