import type IListItem from "../interface/list/IListItem";

export default class SortTools {
  // In English on every device, and by the numbers in the names: "Part 2" comes before "Part 10"
  private static readonly names = new Intl.Collator("en", { numeric: true });

  static sortByName<T extends { Name: string }>(items: Array<T>): Array<T> {
    return items.toSorted((a, b) => SortTools.compareNames(a.Name, b.Name));
  }

  static sortItems<T extends IListItem>(items: Array<T>, sortName: string, isDescending: boolean): Array<T> {
    return items.toSorted((a, b) => SortTools.compareItems(a, b, sortName, isDescending));
  }

  // Those without a value come last in both directions, and those alike in it by name
  static sortByValue<T extends { Name: string }>(
    items: Array<T>,
    getValue: (item: T) => number | undefined,
    isDescending: boolean,
  ): Array<T> {
    return SortTools.sortByName(items).toSorted((a, b) => {
      const valueOfA = getValue(a);
      const valueOfB = getValue(b);
      if (valueOfA === undefined || valueOfB === undefined) {
        return Number(valueOfA === undefined) - Number(valueOfB === undefined);
      }

      return isDescending ? valueOfB - valueOfA : valueOfA - valueOfB;
    });
  }

  private static compareItems(a: IListItem, b: IListItem, sortName: string, isDescending: boolean): number {
    const difference = SortTools.compareValues(
      a.getSortValue?.(sortName) ?? a.Name,
      b.getSortValue?.(sortName) ?? b.Name,
    );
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
