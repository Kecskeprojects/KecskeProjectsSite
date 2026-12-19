import { afterEach, beforeEach } from "vitest";

// Every popover that was opened while closed, in order
export const shownPopovers: Array<HTMLElement> = [];

const openPopovers = new Set<HTMLElement>();

export function isPopoverOpen(element: HTMLElement): boolean {
  return openPopovers.has(element);
}

// jsdom has no popovers. Call once at the top of a test file that renders one: each test gets showPopover and
// hidePopover on every element. As in a browser, opening an open popover or closing a closed one does nothing
export function setUpFakePopovers(): void {
  beforeEach(() => {
    HTMLElement.prototype.showPopover = function (this: HTMLElement) {
      if (!openPopovers.has(this)) {
        openPopovers.add(this);
        shownPopovers.push(this);
      }
    };
    HTMLElement.prototype.hidePopover = function (this: HTMLElement) {
      openPopovers.delete(this);
    };
  });

  afterEach(() => {
    openPopovers.clear();
    shownPopovers.length = 0;
  });
}
