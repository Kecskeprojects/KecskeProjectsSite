import type { JSX } from "react";
import Constants from "../../enum/Constants";
import useListSettings from "../../hooks/useListSettings";
import type IListProps from "../../interface/list/IListProps";
import Icon from "../Icon";
import ListItem from "./ListItem";
import ListPart from "./ListPart";
import ListToolbar from "./ListToolbar";

// A list of anything that describes itself (IListItem), as rows or as cards, in the order and the layout picked in its
// toolbar (useListSettings). Drawing thousands of items at once is slow, so they are split into parts, and only those
// near the screen have their items on the page
export default function List(props: IListProps): JSX.Element {
  const settings = useListSettings(props.name, props.sortOptions ?? []);
  const items = settings.sort(props.items);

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
          {partItems.map((item) => <ListItem key={item.Key} item={item} isGrid={settings.isGrid} />)}
        </ListPart>,
      );
    }

    return <div className={settings.isGrid ? "item-grid" : "item-list"}>{parts}</div>;
  }

  return (
    <>
      <ListToolbar settings={settings} />
      {renderItems()}
    </>
  );
}
