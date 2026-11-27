import { afterEach, describe, expect, it, vi } from "vitest";
import Constants from "../../src/enum/Constants";
import NotificationTypeEnum from "../../src/enum/NotificationTypeEnum";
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

// The Notification component replaces setNotification once it renders; these only build the message for it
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
      notificationId: expect.any(Number),
    });
  });
});

// Before the Notification component has rendered, a message falls back to the browser's alert
describe("setNotification before the Notification component", () => {
  it("shows the message in an alert", () => {
    const alert = vi.fn();
    vi.stubGlobal("alert", alert);

    LogTools.setNotification({ message: "Hello", notificationType: NotificationTypeEnum.Info, notificationId: 1 });

    expect(alert).toHaveBeenCalledWith("Hello");
  });

  it.each([
    { message: "", notificationType: NotificationTypeEnum.Info, notificationId: 1 },
    { message: "Hello", notificationType: NotificationTypeEnum.None, notificationId: 1 },
    { message: "Hello", notificationId: 1 },
  ])("shows nothing without a message or a type: %j", (notification) => {
    const alert = vi.fn();
    vi.stubGlobal("alert", alert);

    LogTools.setNotification(notification);

    expect(alert).not.toHaveBeenCalled();
  });
});
