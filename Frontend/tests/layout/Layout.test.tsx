// @vitest-environment jsdom
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Constants from "../../src/enum/Constants";
import { setUpFakeBackend } from "../common/FakeBackend";
import { renderFrame } from "../common/Frame";
import { setUpVisibleSidebar } from "../common/Sidebar";
import { isPopoverOpen, setUpFakePopovers } from "../mocks/PopoverMock";
import { setUpFakeScrolling } from "../mocks/ScrollMock";

// What the frame does. How it looks in each window is in Layout.browser.test.tsx: without the CSS everything shows here
setUpFakeBackend();
setUpFakePopovers();
setUpFakeScrolling();
setUpVisibleSidebar();

beforeEach(() => localStorage.clear());

afterEach(cleanup);

function button(name: string): HTMLElement {
  return screen.getByRole("button", { name });
}

function sidebar(): HTMLElement {
  return screen.getByRole("complementary", { name: "Menu" });
}

function content(): HTMLElement {
  return screen.getByRole("main");
}

// jsdom knows inert only as an attribute
function isOutOfReach(element: HTMLElement): boolean {
  return element.hasAttribute("inert");
}

describe("Layout", () => {
  it("puts the page beside the sidebar", async () => {
    await renderFrame();

    expect(within(content()).getByRole("link", { name: "A card" })).toBeDefined();
    expect(within(sidebar()).getByRole("link", { name: "Everything" })).toBeDefined();
  });

  it("starts a followed link at the top of the page", async () => {
    await renderFrame();
    expect(window.scrollTo).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("link", { name: "Videos" }));

    expect(screen.getByText("File page")).toBeDefined();
    expect(window.scrollTo).toHaveBeenCalledExactlyOnceWith(0, 0);
  });

  it("folds the sidebar, and remembers it on this device", async () => {
    await renderFrame();

    await userEvent.click(button("Fold the sidebar"));
    expect(button("Unfold the sidebar")).toBeDefined();
    cleanup();

    await renderFrame();
    await userEvent.click(button("Unfold the sidebar"));
    expect(button("Fold the sidebar")).toBeDefined();
    expect(localStorage.getItem(Constants.SidebarFoldedKey)).toBe("false");
  });

  it.each(["Menu", "Open the full sidebar"])("opens the drawer with the %s button, with the page out of reach", async (name) => {
    await renderFrame();
    expect(isOutOfReach(content())).toBe(false);

    await userEvent.click(button(name));
    expect(isPopoverOpen(sidebar())).toBe(true);
    expect(isOutOfReach(content())).toBe(true);

    await userEvent.click(button("Close the full sidebar"));
    expect(isPopoverOpen(sidebar())).toBe(false);
    expect(isOutOfReach(content())).toBe(false);
  });

  it("closes the drawer when a link in it is followed, also to the page it is on", async () => {
    await renderFrame();

    for (const name of ["Videos", "Videos"]) {
      await userEvent.click(button("Menu"));
      expect(isPopoverOpen(sidebar())).toBe(true);

      await userEvent.click(screen.getByRole("link", { name }));
      expect(isPopoverOpen(sidebar())).toBe(false);
    }
  });

  it("skips to the page", async () => {
    await renderFrame();

    await userEvent.tab();
    expect(document.activeElement).toBe(button("Skip to the page"));

    await userEvent.keyboard("{Enter}");
    expect(document.activeElement).toBe(content());
  });
});
