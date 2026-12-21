import Themes from "../enum/Themes";
import type ITheme from "../interface/ITheme";
import StorageTools from "../tools/StorageTools";

// The theme in use, outside React, so main.tsx can apply it before the first render. It is kept per device.
// The methods React calls take this: void, so they can be passed on unbound
export default class ThemeStore {
  static readonly StorageKey = "theme";

  private static current: ITheme = Themes.Default;
  private static readonly listeners = new Set<() => void>();

  // Puts the saved theme on the page
  static apply(): void {
    ThemeStore.show(Themes.get(StorageTools.read(ThemeStore.StorageKey)));
  }

  static set(key: string): void {
    const theme = Themes.get(key);
    StorageTools.save(ThemeStore.StorageKey, theme.key);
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
}
