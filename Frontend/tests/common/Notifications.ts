import { vi } from "vitest";
import LogTools from "../../src/tools/LogTools";
import NotificationStore from "../../src/utilities/NotificationStore";

// Replaces LogTools' three message methods with spies that show nothing, so a test can check what was raised
// (expect(LogTools.setErrorNotification).toHaveBeenCalledWith(...)). vi.restoreAllMocks puts them back
export function catchNotifications(): void {
  vi.spyOn(LogTools, "setErrorNotification").mockImplementation(() => {});
  vi.spyOn(LogTools, "setSuccessNotification").mockImplementation(() => {});
  vi.spyOn(LogTools, "setInfoNotification").mockImplementation(() => {});
}

// The NotificationStore keeps its messages for the whole test file, so a test that raises some empties it afterwards
export function clearNotifications(): void {
  NotificationStore.clear();
}
