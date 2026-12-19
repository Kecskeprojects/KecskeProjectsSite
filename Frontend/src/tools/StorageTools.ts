// What the site remembers on this device. A browser that blocks storage throws: then nothing is remembered
export default class StorageTools {
  static read(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  static save(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Nothing to do: the choice lasts until the page is closed
    }
  }
}
