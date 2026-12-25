// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Constants from "../../src/enum/Constants";
import Themes from "../../src/enum/Themes";
import ThemeStore from "../../src/utilities/ThemeStore";

const page = document.documentElement;

beforeEach(() => {
  localStorage.clear();
  ThemeStore.apply();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ThemeStore", () => {
  it("puts the default theme on the page when none is saved", () => {
    expect(page.dataset.theme).toBe(Themes.Default.key);
    expect(page.dataset.scheme).toBe("dark");
    expect(ThemeStore.getSnapshot()).toBe(Themes.Default);
  });

  it("puts the saved theme on the page", () => {
    localStorage.setItem(Constants.ThemeKey, "ember");

    ThemeStore.apply();

    expect(page.dataset.theme).toBe("ember");
    expect(ThemeStore.getSnapshot().key).toBe("ember");
  });

  // Run by the page long before the main script is there
  it("saves the theme where theme.js finds it", () => {
    ThemeStore.set("paper");
    page.dataset.theme = "";

    runInNewContext(readFileSync("public/assets/theme.js", "utf8"), { document, localStorage });

    expect(page.dataset.theme).toBe("paper");
  });

  // A theme can be renamed or removed after a device saved it
  it("falls back to the default theme when the saved one no longer exists", () => {
    localStorage.setItem(Constants.ThemeKey, "sepia");

    ThemeStore.apply();

    expect(page.dataset.theme).toBe(Themes.Default.key);
  });

  it("shows and saves a chosen theme, a light one with the light scheme", () => {
    ThemeStore.set("paper");

    expect(page.dataset.theme).toBe("paper");
    expect(page.dataset.scheme).toBe("light");
    expect(localStorage.getItem(Constants.ThemeKey)).toBe("paper");
  });

  it("tells its listeners about a change until they unsubscribe", () => {
    const listener = vi.fn();
    const unsubscribe = ThemeStore.subscribe(listener);

    ThemeStore.set("noir");
    expect(listener).toHaveBeenCalledOnce();

    unsubscribe();
    ThemeStore.set("ocean");
    expect(listener).toHaveBeenCalledOnce();
  });
});
