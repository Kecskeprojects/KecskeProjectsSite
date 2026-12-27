import { useState, type JSX } from "react";
import Constants from "../../enum/Constants";
import type IListItem from "../../interface/list/IListItem";
import type IListSettings from "../../interface/list/IListSettings";
import FilterTools from "../../tools/FilterTools";
import Icon from "../Icon";
import ListItem from "./ListItem";
import ListPart from "./ListPart";
import ListToolbar from "./ListToolbar";

// Drawing thousands of items at once is slow, so only the parts near the screen have theirs on the page
export default function List(props: {
  // Without them, always rows, and no toolbar
  settings?: IListSettings;
  // In their order already (settings.sort). Nothing until they are loaded
  items?: Array<IListItem>;
  emptyText: string;
  // Gives each item a button to remove it
  onRemove?: (item: IListItem) => void;
}): JSX.Element {
  const isGrid = props.settings?.isGrid ?? false;
  const [filter, setFilter] = useState<string>("");

  function renderItems(): JSX.Element {
    if (!props.items) {
      return (
        <p className="empty list-loading" role="status">
          <Icon name="loading" />
          Loading…
        </p>
      );
    }

    if (props.items.length === 0) {
      return <p className="empty">{props.emptyText}</p>;
    }

    const items = FilterTools.filterByName(props.items, filter);
    if (items.length === 0) {
      return <p className="empty">No name here matches the filter.</p>;
    }

    const parts: Array<JSX.Element> = [];
    for (let start = 0; start < items.length; start += Constants.ListPartLength) {
      const partItems = items.slice(start, start + Constants.ListPartLength);
      parts.push(
        <ListPart key={start} length={partItems.length} startsNear={start === 0}>
          {partItems.map((item) => (
            <ListItem key={item.Key} item={item} isGrid={isGrid} onRemove={props.onRemove} />
          ))}
        </ListPart>,
      );
    }

    return <div className={isGrid ? "list-cards" : "list-rows"}>{parts}</div>;
  }

  return (
    <>
      {props.settings ? <ListToolbar settings={props.settings} filter={filter} onFilter={setFilter} /> : null}
      {renderItems()}
    </>
  );
}
