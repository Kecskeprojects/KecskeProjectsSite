import { afterEach, beforeEach, vi } from "vitest";

// Every element that was scrolled into view, in order
export const scrolledToElements: Array<Element> = [];

// jsdom has no scrollIntoView, and its scrollTo only writes an error. Call once at the top of a test file that renders
// the frame or the sidebar
export function setUpFakeScrolling(): void {
  beforeEach(() => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolledToElements.push(this);
    };
  });

  afterEach(() => {
    scrolledToElements.length = 0;
    vi.restoreAllMocks();
  });
}
