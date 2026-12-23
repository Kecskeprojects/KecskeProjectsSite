import { useState } from "react";
import LayoutEnum from "../enum/list/LayoutEnum";
import SortDirectionEnum from "../enum/list/SortDirectionEnum";
import type IListItem from "../interface/list/IListItem";
import type IListSettings from "../interface/list/IListSettings";
import type ISortOption from "../interface/list/ISortOption";
import SortTools from "../tools/SortTools";
import StorageTools from "../tools/StorageTools";

// The order, its direction and the layout of a List, which the device remembers by the list's name, so lists of the same kind
// share them. The first order is the default; without any, the items stay in the order they come in
export default function useListSettings(name: string, sortOptions: Array<ISortOption> = []): IListSettings {
  const sortKey = `list-${name}-sort`;
  const directionKey = `list-${name}-direction`;
  const layoutKey = `list-${name}-layout`;
  const [sortName, setSortName] = useState<string | null>(() => StorageTools.read(sortKey));
  // Nothing until one is picked: until then, the order's own
  const [direction, setDirection] = useState<string | null>(() => StorageTools.read(directionKey));
  const [isGrid, setIsGrid] = useState<boolean>(() => StorageTools.read(layoutKey) === LayoutEnum.Grid);

  const sortOption = sortOptions.find((option) => option.name === sortName) ?? sortOptions.at(0);
  const isDescending = direction ? direction === SortDirectionEnum.Descending : sortOption?.isDescendingByDefault === true;

  function changeSort(option: ISortOption): void {
    setSortName(option.name);
    StorageTools.save(sortKey, option.name);
    changeDirection(option.isDescendingByDefault);
  }

  function changeDirection(descending: boolean): void {
    const newDirection = descending ? SortDirectionEnum.Descending : SortDirectionEnum.Ascending;
    setDirection(newDirection);
    StorageTools.save(directionKey, newDirection);
  }

  function changeLayout(layout: string): void {
    setIsGrid(layout === LayoutEnum.Grid);
    StorageTools.save(layoutKey, layout);
  }

  function sort<T extends IListItem>(items?: Array<T>): Array<T> | undefined {
    return items && sortOption ? SortTools.sortItems(items, sortOption.name, isDescending) : items;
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
