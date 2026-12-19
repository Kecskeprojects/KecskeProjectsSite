import { afterEach, beforeEach } from "vitest";

// The sidebar is a popover, which jsdom hides until it is opened; on the site the CSS shows it. Call once at the top of
// a test file that renders it
export function setUpVisibleSidebar(): void {
  const style = document.createElement("style");
  style.textContent = ".sidebar { display: flex; }";

  beforeEach(() => document.head.append(style));
  afterEach(() => style.remove());
}
