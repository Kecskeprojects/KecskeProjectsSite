// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Route } from "react-router-dom";
import Notification from "../../src/components/Notification";
import LogTools from "../../src/tools/LogTools";
import { clearNotifications } from "../common/Notifications";
import { renderAt } from "../common/Rendering";
import { isPopoverOpen, setUpFakePopovers, shownPopovers } from "../mocks/PopoverMock";

function renderPage(): void {
  renderAt(
    "/",
    <Route element={<Notification />}>
      <Route path="/" element={<p>Page</p>} />
    </Route>,
  );
}

setUpFakePopovers();
beforeEach(renderPage);

afterEach(() => {
  cleanup();
  clearNotifications();
  vi.useRealTimers();
});

function raiseError(message: string): void {
  act(() => LogTools.setErrorNotification(message));
}

function shownToasts(): Array<HTMLElement> {
  return [...document.querySelectorAll<HTMLElement>(".notification")];
}

function shownMessages(): Array<string | null> {
  return shownToasts().map((toast) => toast.textContent);
}

// The CSS animation fades a toast out; when it ends, the toast goes. jsdom has no AnimationEvent, so React DOM listens
// for the prefixed webkitAnimationEnd there instead of animationend. Both are fired at the toast: React handles only the
// one it listens for, which removes the toast, so the other changes nothing
function letTheAnimationEnd(message: string): void {
  const toast = screen.getByText(message);

  fireEvent.animationEnd(toast);
  fireEvent(toast, new Event("webkitAnimationEnd", { bubbles: true }));
}

describe("Notification", () => {
  it("shows nothing but the page while there is no message", () => {
    expect(shownToasts()).toEqual([]);
    expect(screen.getByText("Page")).toBeDefined();
  });

  // Raised while App is still loading, before this component is on the page: it waits in the store. It used to fall back
  // to the browser's alert (until 2026-11-30)
  it("shows a message raised before it was on the page", () => {
    cleanup();
    LogTools.setErrorNotification("The server can't be reached.");

    renderPage();

    expect(shownMessages()).toEqual(["The server can't be reached."]);
  });

  it("gives each type its own look", () => {
    act(() => {
      LogTools.setSuccessNotification("Saved.");
      LogTools.setInfoNotification("Copied");
      LogTools.setErrorNotification("Something broke.");
    });

    expect(screen.getByText("Saved.").classList).toContain("success");
    expect(screen.getByText("Copied").classList).toContain("info");
    expect(screen.getByText("Something broke.").classList).toContain("error");
    expect(screen.getByText("Page")).toBeDefined();
  });

  it("stacks the messages, the newest last, and takes each away when its own animation ends", () => {
    raiseError("First");
    raiseError("Second");
    expect(shownMessages()).toEqual(["First", "Second"]);

    raiseError("Third");
    letTheAnimationEnd("Second");
    expect(shownMessages()).toEqual(["First", "Third"]);

    letTheAnimationEnd("First");
    letTheAnimationEnd("Third");
    expect(shownMessages()).toEqual([]);
  });

  // A failed request can raise one message while a component raises another, before the page re-renders
  it("keeps every message raised before the page re-renders", () => {
    act(() => {
      LogTools.setErrorNotification("First");
      LogTools.setErrorNotification("Second");
    });

    expect(shownMessages()).toEqual(["First", "Second"]);
  });

  // The messages' id is the toast's React key. It was the time, so two messages in one millisecond shared it (fixed
  // 2026-11-27). The clock is stopped here, which gave both the same id before
  it("keeps the second toast when the first one ends, also within one millisecond", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    act(() => {
      LogTools.setErrorNotification("First");
      LogTools.setErrorNotification("Second");
    });
    const second = screen.getByText("Second");

    letTheAnimationEnd("First");

    expect(shownToasts()).toEqual([second]);
  });

  // In a new element, so its animation, and with it the time it is shown, starts over
  it("shows a repeated message once, in a toast that starts over", () => {
    raiseError("The server can't be reached.");
    const before = screen.getByText("The server can't be reached.");

    raiseError("The server can't be reached.");

    expect(shownMessages()).toEqual(["The server can't be reached."]);
    expect(screen.getByText("The server can't be reached.")).not.toBe(before);
  });

  describe("the popover", () => {
    function toasts(): HTMLElement {
      const element = document.querySelector<HTMLElement>(".notifications");
      if (!element) {
        throw new Error("The toasts' popover isn't on the page.");
      }
      return element;
    }

    it("is open all the time, and opened only once without anything above it", () => {
      expect(isPopoverOpen(toasts())).toBe(true);

      raiseError("First");
      raiseError("Second");

      expect(isPopoverOpen(toasts())).toBe(true);
      expect(shownPopovers).toHaveLength(1);
    });

    // The browser puts what opened last on top, so a dialog opened since would cover the message
    it("opens again for a new message while a dialog is open, to lie above it", () => {
      const dialog = document.createElement("dialog");
      dialog.open = true;
      document.body.append(dialog);

      raiseError("Something broke.");
      dialog.remove();

      expect(isPopoverOpen(toasts())).toBe(true);
      expect(shownPopovers).toEqual([toasts(), toasts()]);
    });
  });
});
