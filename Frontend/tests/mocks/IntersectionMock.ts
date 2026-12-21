import { act, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, vi } from "vitest";

// What tells each observed element's observer whether the element is near the screen
const listeners = new Map<Element, (isNear: boolean) => void>();

// Whether an element is near the screen when it is first observed; nothing until the browser says
let startNear: boolean | undefined = true;

class FakeIntersectionObserver {
  private readonly callback: IntersectionObserverCallback;
  private readonly elements: Array<Element> = [];

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
  }

  observe(element: Element): void {
    const tell = (isNear: boolean): void => {
      const change = { target: element, isIntersecting: isNear } as unknown as IntersectionObserverEntry;
      this.callback([change], this as unknown as IntersectionObserver);
    };

    this.elements.push(element);
    listeners.set(element, tell);
    if (startNear !== undefined) {
      tell(startNear);
    }
  }

  disconnect(): void {
    this.elements.forEach((element) => listeners.delete(element));
  }
}

// jsdom has no IntersectionObserver and no places for the elements. Call once at the top of a test file that renders a
// long list. Every part of it is near the screen, unless the test calls startAwayFromScreen first
export function setUpFakeIntersections(): void {
  beforeEach(() => {
    startNear = true;
    vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    listeners.clear();
  });
}

export function startAwayFromScreen(): void {
  startNear = false;
}

// As in the moment after an element is on the page, before the browser first says where it is
export function startUntold(): void {
  startNear = undefined;
}

// As if the page had been scrolled there, or away from it. An element that was just added is observed a moment later
export async function setNear(element: Element, isNear: boolean): Promise<void> {
  await waitFor(() => expect(listeners.has(element)).toBe(true));
  act(() => listeners.get(element)?.(isNear));
}
