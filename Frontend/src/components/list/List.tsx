import { useState, type JSX } from "react";
import Constants from "../../enum/Constants";
import LayoutEnum from "../../enum/list/LayoutEnum";
import SortDirectionEnum from "../../enum/list/SortDirectionEnum";
import type IListProps from "../../interface/list/IListProps";
import type ISortOption from "../../interface/list/ISortOption";
import SortTools from "../../tools/SortTools";
import StorageTools from "../../tools/StorageTools";
import Icon from "../Icon";
import ListItem from "./ListItem";
import ListPart from "./ListPart";
import ListToolbar from "./ListToolbar";

// A list of anything that describes itself (IListItem), as rows or as cards. It orders the items, and the device remembers
// the order, its direction and the layout. Drawing thousands of items at once is slow, so they are split into parts, and only those near
// the screen have their items on the page
export default function List(props: IListProps): JSX.Element {
  const { sortOptions = [] } = props;
  const sortKey = `list-${props.name}-sort`;
  const directionKey = `list-${props.name}-direction`;
  const layoutKey = `list-${props.name}-layout`;
  const [sortName, setSortName] = useState<string | null>(() => StorageTools.read(sortKey));
  // Nothing until one is picked: until then, the order's own
  const [direction, setDirection] = useState<string | null>(() => StorageTools.read(directionKey));
  const [isGrid, setIsGrid] = useState<boolean>(() => StorageTools.read(layoutKey) === LayoutEnum.Grid);

  const sortOption = sortOptions.find((option) => option.name === sortName) ?? sortOptions.at(0);
  const isDescending = direction ? direction === SortDirectionEnum.Descending : sortOption?.isDescendingByDefault === true;
  const items = props.items && sortOption ? SortTools.sortItems(props.items, sortOption.name, isDescending) : props.items;

  // Each order starts in its own direction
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

  function renderItems(): JSX.Element {
    if (!items) {
      return (
        <p className="empty list-loading" role="status">
          <Icon name="loading" />
          Loading…
        </p>
      );
    }

    if (items.length === 0) {
      return <p className="empty">{props.emptyText}</p>;
    }

    // One ListPart for each ListPartLength items, the last one shorter
    const parts: Array<JSX.Element> = [];
    for (let start = 0; start < items.length; start += Constants.ListPartLength) {
      const partItems = items.slice(start, start + Constants.ListPartLength);
      parts.push(
        <ListPart key={start} length={partItems.length} startsNear={start === 0}>
          {partItems.map((item) => <ListItem key={item.Key} item={item} isGrid={isGrid} />)}
        </ListPart>,
      );
    }

    return <div className={isGrid ? "item-grid" : "item-list"}>{parts}</div>;
  }

  return (
    <>
      <ListToolbar
        sortOptions={sortOptions}
        sortOption={sortOption}
        isDescending={isDescending}
        isGrid={isGrid}
        onSortChange={changeSort}
        onReverse={() => changeDirection(!isDescending)}
        onLayoutChange={changeLayout}
      />
      {renderItems()}
    </>
  );
}
