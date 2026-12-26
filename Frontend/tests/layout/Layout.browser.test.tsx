import { cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import "../../src/css/index.css";
import Constants from "../../src/enum/Constants";
import LogTools from "../../src/tools/LogTools";
import { setUpFakeBackend } from "../common/FakeBackend";
import { renderFrame } from "../common/Frame";
import { clearNotifications } from "../common/Notifications";
import { loggedInUser } from "../common/Rendering";

// The frame in a real browser with the site's CSS, which picks its form by the window's width
setUpFakeBackend();

beforeEach(() => localStorage.clear());

afterEach(() => {
  cleanup();
  clearNotifications();
});

const wideWindow = 1280;
const tablet = 900;
const phone = 375;

async function renderFrameAt(width: number, path?: string): Promise<void> {
  await page.viewport(width, 700);
  await renderFrame(path);
}

function find(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) {
    throw new Error(`Nothing on the page matches ${selector}`);
  }

  return element;
}

function shows(selector: string): boolean {
  return find(selector).checkVisibility();
}

// The sidebar can be hidden and the page inert, so neither is looked for by its role
function sidebar(): HTMLElement {
  return find(`#${Constants.SidebarId}`);
}

function content(): HTMLElement {
  return find(".content");
}

function isDrawerOpen(): boolean {
  return sidebar().matches(":popover-open");
}

// The frame's pieces that show at this width
function shownPieces(): Array<string> {
  const pieces = [
    ".top-bar",
    ".sidebar",
    ".fold-button",
    ".drawer-button",
    ".sidebar-head .wordmark",
    ".sidebar-item .label",
    ".sidebar-item .count",
  ];
  return pieces.filter((selector) => shows(selector));
}

// The left edge and the width, in whole pixels
function place(element: Element): [number, number] {
  const box = element.getBoundingClientRect();
  return [Math.round(box.left), Math.round(box.width)];
}

async function click(name: string): Promise<void> {
  await page.getByRole("button", { name }).click();
}

// The names of what the Tab key reaches, from where the focus is
async function tabThrough(count: number): Promise<Array<string>> {
  const names: Array<string> = [];
  for (let i = 0; i < count; i++) {
    await userEvent.tab();
    const element = document.activeElement;
    names.push(element?.getAttribute("aria-label") ?? element?.getAttribute("title") ?? element?.textContent ?? "");
  }
  return names;
}

describe("the forms of the frame", () => {
  it.each([
    [1101, [".sidebar", ".fold-button", ".sidebar-head .wordmark", ".sidebar-item .label", ".sidebar-item .count"], 272],
    [1100, [".sidebar", ".drawer-button"], 80],
    [641, [".sidebar", ".drawer-button"], 80],
    [640, [".top-bar"], 0],
  ])("has at %i pixels its own pieces, and the page in the rest of the window", async (width, pieces, pageLeft) => {
    await renderFrameAt(width);

    expect(shownPieces()).toEqual(pieces);
    expect(place(content())[0]).toBe(pageLeft);
    expect(document.documentElement.scrollWidth).toBe(document.documentElement.clientWidth);
  });

  it("folds into the rail in a wide window", async () => {
    await renderFrameAt(wideWindow);

    await click("Fold the sidebar");

    await waitFor(() => expect(place(sidebar())).toEqual([0, 80]));
    expect(shownPieces()).toEqual([".sidebar", ".fold-button"]);
    expect(place(content())[0]).toBe(80);
  });

  // A phone on its side: what doesn't fit scrolls, and doesn't lie over the buttons below
  it.each([812, wideWindow])("keeps its parts apart in a low window of %i pixels", async (width) => {
    await page.viewport(width, 360);
    await renderFrame("/files", loggedInUser("Admin"));
    const footTop = find(".sidebar-foot").getBoundingClientRect().top;

    for (const name of ["Categories", "Firewall"]) {
      const item = screen.getByTitle(name);
      item.scrollIntoView({ block: "nearest" });
      expect(item.getBoundingClientRect().bottom).toBeLessThanOrEqual(footTop);
    }
  });

  it("shows the file directories of the open category, but not in the rail", async () => {
    await renderFrameAt(wideWindow);
    await page.getByRole("link", { name: "Videos 12" }).click();
    await waitFor(() => expect(shows(".sidebar-file-directory-list")).toBe(true));

    await page.viewport(tablet, 700);

    await waitFor(() => expect(shows(".sidebar-file-directory-list")).toBe(false));
  });
});

describe("the drawer", () => {
  it.each([
    [tablet, "Open the full sidebar", 80],
    [phone, "Menu", 0],
  ])("lies over the page at %i pixels, which stays in its place", async (width, opener, pageLeft) => {
    await renderFrameAt(width);

    await click(opener);

    await waitFor(() => expect(place(sidebar())).toEqual([0, 300]));
    expect(shows(".sidebar-item .label")).toBe(true);
    expect(place(content())[0]).toBe(pageLeft);

    await click("Close the full sidebar");
    await waitFor(() => expect(isDrawerOpen()).toBe(false));
    expect(content().inert).toBe(false);
  });

  it("closes on Esc", async () => {
    await renderFrameAt(phone);
    await click("Menu");
    await waitFor(() => expect(isDrawerOpen()).toBe(true));

    await userEvent.keyboard("{Escape}");

    await waitFor(() => expect(isDrawerOpen()).toBe(false));
  });

  // The place of the page's link, which a click must not follow while the drawer is open
  it("closes on a click beside it, which doesn't reach the page", async () => {
    await renderFrameAt(tablet);
    const card = screen.getByRole("link", { name: "A card" });
    card.style.marginLeft = "400px";
    await click("Open the full sidebar");
    await waitFor(() => expect(content().inert).toBe(true));

    await page.elementLocator(card).click({ force: true });

    await waitFor(() => expect(isDrawerOpen()).toBe(false));
    expect(screen.getByRole("link", { name: "A card" })).toBe(card);
  });

  it("stays open while the theme list in it opens and closes", async () => {
    await renderFrameAt(phone);
    await click("Menu");

    await page.getByTitle("Theme: Midnight").click();
    await waitFor(() => expect(shows(".theme-menu")).toBe(true));
    await userEvent.keyboard("{Escape}");

    await waitFor(() => expect(shows(".theme-menu")).toBe(false));
    expect(isDrawerOpen()).toBe(true);
  });

  // What the browser opened last lies on top
  it("doesn't cover a message", async () => {
    await renderFrameAt(phone);
    await click("Menu");
    await waitFor(() => expect(isDrawerOpen()).toBe(true));

    LogTools.setErrorNotification("Something broke.");

    const toast = await screen.findByText("Something broke.");
    const left = place(toast)[0];
    expect(left).toBeLessThan(300);
    await waitFor(() => {
      expect(document.elementFromPoint(left + 5, toast.getBoundingClientRect().top + 20)).toBe(toast);
    });
  });

  it("opens with the current file directory in sight", async () => {
    await renderFrameAt(phone, "/files/Videos/2024");
    // Too low for the whole list
    await page.viewport(phone, 320);

    await click("Menu");

    await waitFor(() => expect(find(".sidebar-scroll").scrollTop).toBeGreaterThan(0));
    const current = find(".sidebar-item[aria-current]").getBoundingClientRect();
    expect(current.bottom).toBeLessThanOrEqual(find(".sidebar-scroll").getBoundingClientRect().bottom + 1);
  });

  it("keeps its form when the window is made wider", async () => {
    await renderFrameAt(tablet);
    await click("Open the full sidebar");
    await waitFor(() => expect(isDrawerOpen()).toBe(true));

    await page.viewport(wideWindow, 700);

    await waitFor(() => expect(place(content())[0]).toBe(272));
    expect(place(sidebar())).toEqual([0, 300]);
  });
});

describe("the Tab key", () => {
  it("goes from the way to the page through the sidebar to the page", async () => {
    await renderFrameAt(wideWindow);
    screen.getByRole("button", { name: "Skip to the page" }).focus();

    expect(await tabThrough(8)).toEqual([
      "Kecske Projects",
      "Fold the sidebar",
      "Categories",
      "Videos",
      "Theme: Midnight",
      "My profile",
      "Sign out",
      "A card",
    ]);
  });

  it("stays out of the page while the drawer is open", async () => {
    await renderFrameAt(tablet);
    await click("Open the full sidebar");
    await waitFor(() => expect(isDrawerOpen()).toBe(true));

    expect(await tabThrough(5)).toEqual(["Categories", "Videos", "Theme: Midnight", "My profile", "Sign out"]);
    expect(await tabThrough(3)).not.toContain("A card");
  });
});
