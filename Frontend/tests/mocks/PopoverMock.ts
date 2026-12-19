import { afterEach, beforeEach } from "vitest";

// Every popover that was opened while closed, in order
export const shownPopovers: Array<HTMLElement> = [];

const openPopovers = new Set<HTMLElement>();

export function isPopoverOpen(element: HTMLElement): boolean {
  return openPopovers.has(element);
}

// A browser announces both when it opens or closes one: beforetoggle before, and toggle a moment after, here at once
function announce(element: HTMLElement, eventName: "beforetoggle" | "toggle", newState: "open" | "closed"): void {
  element.dispatchEvent(Object.assign(new Event(eventName), { newState }));
}

// What a browser does after a click on a button with popovertarget
function followPopoverTarget(e: MouseEvent): void {
  const button = e.target instanceof Element ? e.target.closest("button[popovertarget]") : null;
  const popover = document.getElementById(button?.getAttribute("popovertarget") ?? "");
  if (!button || !popover) {
    return;
  }

  if (openPopovers.has(popover)) {
    popover.hidePopover();
  } else if (button.getAttribute("popovertargetaction") !== "hide") {
    popover.showPopover();
  }
}

// jsdom has no popovers. Call once at the top of a test file that renders one: each test gets showPopover and
// hidePopover on every element, their two events, and buttons that open and close their popovertarget. As in a
// browser, opening an open popover or closing a closed one does nothing
export function setUpFakePopovers(): void {
  beforeEach(() => {
    HTMLElement.prototype.showPopover = function (this: HTMLElement) {
      if (!openPopovers.has(this)) {
        announce(this, "beforetoggle", "open");
        openPopovers.add(this);
        // jsdom hides every popover that a browser wouldn't call open, and it calls none open
        this.style.display = "block";
        shownPopovers.push(this);
        announce(this, "toggle", "open");
      }
    };
    HTMLElement.prototype.hidePopover = function (this: HTMLElement) {
      if (openPopovers.has(this)) {
        announce(this, "beforetoggle", "closed");
        openPopovers.delete(this);
        this.style.display = "";
        announce(this, "toggle", "closed");
      }
    };
    document.addEventListener("click", followPopoverTarget);
  });

  afterEach(() => {
    document.removeEventListener("click", followPopoverTarget);
    openPopovers.clear();
    shownPopovers.length = 0;
  });
}
