import { useState } from "react";
import type IListItem from "../interface/list/IListItem";
import type IListSettings from "../interface/list/IListSettings";
import type ISortOption from "../interface/list/ISortOption";
import SortTools from "../tools/SortTools";

// The order, its direction and the layout of a List, which the device remembers by the list's name, so lists of the same kind
// share them. The first order is the default; without any, the items stay in the order they come in
export default function useListSettings(name: string, sortOptions: Array<ISortOption> = []): IListSettings {
  const sortKey = `list-${name}-sort`;
  const descendingKey = `list-${name}-descending`;
  const gridKey = `list-${name}-grid`;

  const [sortName, setSortName] = useState<string | null>(() => localStorage.getItem(sortKey));
  const sortOption = sortOptions.find((option) => option.name === sortName) ?? sortOptions.at(0);
  const [isDescending, setIsDescending] = useState<boolean>(
    () => (localStorage.getItem(descendingKey) ?? String(sortOption?.isDescendingByDefault)) === "true",
  );
  const [isGrid, setIsGrid] = useState<boolean>(() => localStorage.getItem(gridKey) === "true");

  function changeSort(option: ISortOption): void {
    setSortName(option.name);
    localStorage.setItem(sortKey, option.name);
    changeDirection(option.isDescendingByDefault);
  }

  function changeDirection(descending: boolean): void {
    setIsDescending(descending);
    localStorage.setItem(descendingKey, String(descending));
  }

  function changeLayout(grid: boolean): void {
    setIsGrid(grid);
    localStorage.setItem(gridKey, String(grid));
  }

  function sort<T extends IListItem>(items: Array<T>): Array<T> {
    return sortOption ? SortTools.sortItems(items, sortOption.name, isDescending) : items;
  }

  return {
    sortOptions,
    sortOption,
    isDescending,
    isGrid,
    changeSort,
    reverse: () => changeDirection(!isDescending),
    changeLayout,
    sort,
  };
}
