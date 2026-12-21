import { useState, type JSX } from "react";
import Constants from "../../enum/Constants";
import LayoutEnum from "../../enum/LayoutEnum";
import type IListProps from "../../interface/IListProps";
import type ISortOption from "../../interface/ISortOption";
import SortTools from "../../tools/SortTools";
import StorageTools from "../../tools/StorageTools";
import Icon from "../Icon";
import IconButton from "../IconButton";
import ListItem from "./ListItem";
import ListPart from "./ListPart";

// A list of anything that describes itself (IListItem), as rows or as cards. It orders the items, and the device remembers
// the order and the layout. Drawing thousands of items at once is slow, so they are split into parts, and only those near
// the screen have their items on the page
export default function List(props: IListProps): JSX.Element {
  const { sortOptions = [] } = props;
  const sortKey = `list-${props.name}-sort`;
  const layoutKey = `list-${props.name}-layout`;
  const [sortName, setSortName] = useState<string | null>(() => StorageTools.read(sortKey));
  const [isGrid, setIsGrid] = useState<boolean>(() => StorageTools.read(layoutKey) === LayoutEnum.Grid);

  const sortOption = sortOptions.find((option) => option.name === sortName) ?? sortOptions.at(0);
  const items = props.items && sortOption ? SortTools.sortItems(props.items, sortOption) : props.items;

  function changeSort(name: string): void {
    setSortName(name);
    StorageTools.save(sortKey, name);
  }

  function changeLayout(layout: string): void {
    setIsGrid(layout === LayoutEnum.Grid);
    StorageTools.save(layoutKey, layout);
  }

  function renderSortButton(option: ISortOption): JSX.Element {
    return (
      <button
        key={option.name}
        type="button"
        className="pill"
        aria-pressed={option === sortOption}
        onClick={() => changeSort(option.name)}
      >
        {option.label}
      </button>
    );
  }

  function renderToolbar(): JSX.Element {
    return (
      <div className="toolbar">
        {sortOptions.length > 0 ? (
          <div className="pills small" role="group" aria-label="Order">
            {sortOptions.map((option) => renderSortButton(option))}
          </div>
        ) : (
          <></>
        )}
        <div className="layout-switch" role="group" aria-label="Layout">
          <IconButton icon="list" label="List" isPressed={!isGrid} onClick={() => changeLayout(LayoutEnum.List)} />
          <IconButton icon="grid" label="Grid" isPressed={isGrid} onClick={() => changeLayout(LayoutEnum.Grid)} />
        </div>
      </div>
    );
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
      {renderToolbar()}
      {renderItems()}
    </>
  );
}
