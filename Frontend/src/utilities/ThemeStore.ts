import type ITheme from "../interface/ITheme";
import Themes from "./Themes";

// The theme in use, outside React, so main.tsx can apply it before the first render. It is kept per device.
// The methods React calls take this: void, so they can be passed on unbound
export default class ThemeStore {
  static readonly StorageKey = "theme";

  private static current: ITheme = Themes.Default;
  private static readonly listeners = new Set<() => void>();

  // Puts the saved theme on the page
  static apply(): void {
    ThemeStore.show(Themes.get(ThemeStore.readSaved()));
  }

  static set(key: string): void {
    const theme = Themes.get(key);
    ThemeStore.save(theme.key);
    ThemeStore.show(theme);
  }

  // For useSyncExternalStore
  static getSnapshot(this: void): ITheme {
    return ThemeStore.current;
  }

  static subscribe(this: void, listener: () => void): () => void {
    ThemeStore.listeners.add(listener);
    return () => ThemeStore.listeners.delete(listener);
  }

  // The attributes choose the blocks in css/variables.css
  private static show(theme: ITheme): void {
    document.documentElement.dataset.theme = theme.key;
    document.documentElement.dataset.scheme = theme.isLight ? "light" : "dark";

    ThemeStore.current = theme;
    ThemeStore.listeners.forEach((listener) => listener());
  }

  // A browser that blocks storage throws: the theme then lasts until the page is closed
  private static readSaved(): string | null {
    try {
      return localStorage.getItem(ThemeStore.StorageKey);
    } catch {
      return null;
    }
  }

  private static save(key: string): void {
    try {
      localStorage.setItem(ThemeStore.StorageKey, key);
    } catch {
      // Nothing to do: the page shows the theme anyway
    }
  }
}
