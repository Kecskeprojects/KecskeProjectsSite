import { vi } from "vitest";
import LogTools from "../../src/tools/LogTools";

// Replaces LogTools' three message methods with spies that show nothing, so a test can check what was raised
// (expect(LogTools.setErrorNotification).toHaveBeenCalledWith(...)). vi.restoreAllMocks puts them back
export function catchNotifications(): void {
  vi.spyOn(LogTools, "setErrorNotification").mockImplementation(() => {});
  vi.spyOn(LogTools, "setSuccessNotification").mockImplementation(() => {});
  vi.spyOn(LogTools, "setInfoNotification").mockImplementation(() => {});
}

// Taken when a test file first imports this, before anything renders
const originalSetNotification = LogTools.setNotification;

// The Notification component replaces LogTools.setNotification with its own when it renders (a plain assignment, which
// vi.restoreAllMocks doesn't undo). A test that renders it calls this afterwards
export function restoreSetNotification(): void {
  LogTools.setNotification = originalSetNotification;
}
