import type IListItem from "../interface/list/IListItem";

export default class FilterTools {
  // Each word may be anywhere in the name, and "arviz 2026" finds "2026.Árvíz.mkv" too
  static filterByName(items: Array<IListItem>, text: string): Array<IListItem> {
    const words = FilterTools.simplify(text).split(/\s+/);
    return items.filter((item) => {
      const name = FilterTools.simplify(item.Name);
      return words.every((word) => name.includes(word));
    });
  }

  // Without accents and capitals
  private static simplify(text: string): string {
    return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  }
}
