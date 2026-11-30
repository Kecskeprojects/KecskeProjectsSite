// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Route } from "react-router-dom";
import Notification from "../../src/components/Notification";
import LogTools from "../../src/tools/LogTools";
import { clearNotifications } from "../common/Notifications";
import { renderAt } from "../common/Rendering";

function renderPage(): void {
  renderAt(
    "/",
    <Route element={<Notification />}>
      <Route path="/" element={<p>Page</p>} />
    </Route>,
  );
}

beforeEach(renderPage);

afterEach(() => {
  cleanup();
  clearNotifications();
  vi.useRealTimers();
});

function raiseError(message: string): void {
  act(() => LogTools.setErrorNotification(message));
}

function shownNotification(): HTMLElement | null {
  return document.querySelector(".notification-base");
}

// The CSS animation fades the message out; when it ends, the next one comes. jsdom has no AnimationEvent, so React DOM
// listens for the prefixed webkitAnimationEnd there instead of animationend. Both are fired at the shown element: React
// handles only the one it listens for, which removes that element, so the other changes nothing
function letTheAnimationEnd(): void {
  const element = shownNotification();
  if (!element) {
    throw new Error("No notification is shown, so no animation can end.");
  }

  fireEvent.animationEnd(element);
  fireEvent(element, new Event("webkitAnimationEnd", { bubbles: true }));
}

describe("Notification", () => {
  it("shows nothing but the page while there is no message", () => {
    expect(shownNotification()).toBeNull();
    expect(screen.getByText("Page")).toBeDefined();
  });

  // Raised while App is still loading, before this component is on the page: it waits in the store. It used to fall back
  // to the browser's alert (until 2026-11-30)
  it("shows a message raised before it was on the page", () => {
    cleanup();
    LogTools.setErrorNotification("The server can't be reached.");

    renderPage();

    expect(shownNotification()?.textContent).toBe("The server can't be reached.");
  });

  it("shows a message with its type's look, above the page", () => {
    act(() => LogTools.setSuccessNotification("Saved."));

    expect(shownNotification()?.textContent).toBe("Saved.");
    expect(shownNotification()?.classList).toContain("success-notification");
    expect(screen.getByText("Page")).toBeDefined();
  });

  it("gives each type its own look", () => {
    act(() => LogTools.setInfoNotification("Your session has expired."));
    expect(shownNotification()?.classList).toContain("info-notification");

    letTheAnimationEnd();
    raiseError("Something broke.");
    expect(shownNotification()?.classList).toContain("error-notification");
  });

  it("shows the messages one after another, each until its animation ends", () => {
    raiseError("First");
    raiseError("Second");
    expect(shownNotification()?.textContent).toBe("First");

    letTheAnimationEnd();
    expect(shownNotification()?.textContent).toBe("Second");

    letTheAnimationEnd();
    expect(shownNotification()).toBeNull();
  });

  // A failed request can raise one message while a component raises another, before the page re-renders
  it("keeps every message raised before the page re-renders", () => {
    act(() => {
      LogTools.setErrorNotification("First");
      LogTools.setErrorNotification("Second");
    });

    expect(shownNotification()?.textContent).toBe("First");
    letTheAnimationEnd();
    expect(shownNotification()?.textContent).toBe("Second");
  });

  // The messages' id is the shown one's React key. It was the time, so two messages in one millisecond shared it and the
  // second reused the first one's element: its animation had ended and didn't start again, so it never went away (fixed
  // 2026-11-27). The clock is stopped here, which gave both the same id before
  it("shows the next message in an element of its own, also within one millisecond", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    act(() => {
      LogTools.setErrorNotification("First");
      LogTools.setErrorNotification("Second");
    });
    const first = shownNotification();

    letTheAnimationEnd();

    expect(shownNotification()?.textContent).toBe("Second");
    expect(shownNotification()).not.toBe(first);
  });

  it("leaves out a message that is already waiting", () => {
    raiseError("The server can't be reached.");
    raiseError("The server can't be reached.");
    raiseError("Something else");

    letTheAnimationEnd();
    expect(shownNotification()?.textContent).toBe("Something else");
    letTheAnimationEnd();
    expect(shownNotification()).toBeNull();
  });
});
