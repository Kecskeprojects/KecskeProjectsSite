// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ThemeMenu from "../../../src/components/sidebar/ThemeMenu";
import Themes from "../../../src/utilities/Themes";
import ThemeStore from "../../../src/utilities/ThemeStore";
import { isPopoverOpen, setUpFakePopovers } from "../../mocks/PopoverMock";

setUpFakePopovers();

beforeEach(() => {
  localStorage.clear();
  ThemeStore.apply();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// The button, named after the theme in use, and the list it opens
function openButton(): HTMLElement {
  return screen.getByTitle(/^Theme: /);
}

function list(): HTMLElement {
  const element = document.getElementById(openButton().getAttribute("popovertarget") ?? "");
  if (!element) {
    throw new Error("The button has no list");
  }

  return element;
}

describe("ThemeMenu", () => {
  it("lists every theme, the dark and the light ones apart, and marks the one in use", async () => {
    const user = userEvent.setup();
    render(<ThemeMenu />);

    await user.click(openButton());

    const [dark, light] = ["Dark", "Light"].map((name) =>
      within(screen.getByRole("group", { name }))
        .getAllByRole("button")
        .map((option) => option.querySelector("strong")?.textContent),
    );
    expect(dark).toEqual(Themes.All.filter((theme) => !theme.isLight).map((theme) => theme.label));
    expect(light).toEqual(Themes.All.filter((theme) => theme.isLight).map((theme) => theme.label));
    expect(screen.getByRole("button", { pressed: true }).textContent).toContain(Themes.Default.label);
  });

  it("changes the theme and closes the list", async () => {
    const user = userEvent.setup();
    render(<ThemeMenu />);

    await user.click(openButton());
    expect(isPopoverOpen(list())).toBe(true);

    await user.click(screen.getByRole("button", { name: /^Paper/ }));
    expect(document.documentElement.dataset.theme).toBe("paper");
    expect(openButton().title).toBe("Theme: Paper");
    expect(isPopoverOpen(list())).toBe(false);
  });

  it("places the list above its button", async () => {
    const user = userEvent.setup();
    vi.spyOn(document.documentElement, "clientHeight", "get").mockReturnValue(800);
    render(<ThemeMenu />);
    // 14 pixels from the window's left edge, and its upper edge 100 above the lower one
    openButton().getBoundingClientRect = () => new DOMRect(14, 700, 50, 36);

    await user.click(openButton());

    expect({ left: list().style.left, bottom: list().style.bottom }).toEqual({ left: "14px", bottom: "108px" });
  });
});
