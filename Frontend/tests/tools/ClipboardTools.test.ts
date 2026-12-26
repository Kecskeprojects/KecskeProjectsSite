// @vitest-environment jsdom
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ClipboardTools from "../../src/tools/ClipboardTools";
import LogTools from "../../src/tools/LogTools";
import { catchNotifications } from "../common/Notifications";

// userEvent.setup gives the page a clipboard, which jsdom doesn't have
beforeEach(() => {
  catchNotifications();
  userEvent.setup();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ClipboardTools.copy", () => {
  it("copies the text and says so", async () => {
    await ClipboardTools.copy("some text");

    expect(LogTools.setInfoNotification).toHaveBeenCalledWith("Copied");
    expect(await navigator.clipboard.readText()).toBe("some text");
  });

  it("says to copy it by hand when the browser refuses", async () => {
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("Not allowed"));

    await ClipboardTools.copy("some text");

    expect(LogTools.setErrorNotification).toHaveBeenCalledWith("Couldn't copy: select it and copy it by hand");
    expect(LogTools.setInfoNotification).not.toHaveBeenCalled();
  });
});
