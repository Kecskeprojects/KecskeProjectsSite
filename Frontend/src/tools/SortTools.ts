import type IListItem from "../interface/list/IListItem";

export default class SortTools {
  // In English on every device, and by the numbers in the names: "Part 2" comes before "Part 10"
  private static readonly names = new Intl.Collator("en", { numeric: true });

  static sortByName<T extends { Name: string }>(items: Array<T>): Array<T> {
    return items.toSorted((a, b) => SortTools.compareNames(a.Name, b.Name));
  }

  // The sort name is an ISortOption's
  static sortItems<T extends IListItem>(items: Array<T>, sortName: string, isDescending: boolean): Array<T> {
    return items.toSorted((a, b) => SortTools.compareItems(a, b, sortName, isDescending));
  }

  // By their groups first, then in the chosen order, and by name where that finds no difference
  private static compareItems(a: IListItem, b: IListItem, sortName: string, isDescending: boolean): number {
    if (a.SortGroup !== b.SortGroup) {
      return a.SortGroup - b.SortGroup;
    }

    const difference = SortTools.compareValues(a.getSortValue(sortName), b.getSortValue(sortName));
    if (difference !== 0) {
      return isDescending ? -difference : difference;
    }

    return SortTools.compareNames(a.Name, b.Name);
  }

  private static compareValues(a: string | number, b: string | number): number {
    if (typeof a === "number" && typeof b === "number") {
      return a - b;
    }

    return SortTools.compareNames(String(a), String(b));
  }

  private static compareNames(a: string, b: string): number {
    return SortTools.names.compare(a, b);
  }
}
