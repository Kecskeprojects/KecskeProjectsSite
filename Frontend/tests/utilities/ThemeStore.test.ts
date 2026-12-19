// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Themes from "../../src/utilities/Themes";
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
    localStorage.setItem(ThemeStore.StorageKey, "ember");

    ThemeStore.apply();

    expect(page.dataset.theme).toBe("ember");
    expect(ThemeStore.getSnapshot().key).toBe("ember");
  });

  // A theme can be renamed or removed after a device saved it
  it("falls back to the default theme when the saved one no longer exists", () => {
    localStorage.setItem(ThemeStore.StorageKey, "sepia");

    ThemeStore.apply();

    expect(page.dataset.theme).toBe(Themes.Default.key);
  });

  it("shows and saves a chosen theme, a light one with the light scheme", () => {
    ThemeStore.set("paper");

    expect(page.dataset.theme).toBe("paper");
    expect(page.dataset.scheme).toBe("light");
    expect(localStorage.getItem(ThemeStore.StorageKey)).toBe("paper");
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

  it("still changes the theme in a browser that blocks storage", () => {
    const blocked = () => {
      throw new DOMException("Blocked", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);

    ThemeStore.set("forest");
    expect(page.dataset.theme).toBe("forest");

    ThemeStore.apply();
    expect(page.dataset.theme).toBe(Themes.Default.key);
  });
});
