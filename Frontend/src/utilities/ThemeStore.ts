import Themes from "../enum/Themes";
import type ITheme from "../interface/ITheme";

// Outside React, so main.tsx can apply the theme before the first render
export default class ThemeStore {
  static readonly StorageKey = "theme";

  private static current: ITheme = Themes.Default;
  private static readonly listeners = new Set<() => void>();

  static apply(): void {
    ThemeStore.show(Themes.get(localStorage.getItem(ThemeStore.StorageKey)));
  }

  static set(key: string): void {
    const theme = Themes.get(key);
    localStorage.setItem(ThemeStore.StorageKey, theme.key);
    ThemeStore.show(theme);
  }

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
