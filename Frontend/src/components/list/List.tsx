import type { JSX } from "react";
import Constants from "../../enum/Constants";
import type IListProps from "../../interface/list/IListProps";
import Icon from "../Icon";
import ListItem from "./ListItem";
import ListPart from "./ListPart";
import ListToolbar from "./ListToolbar";

// Drawing thousands of items at once is slow, so only the parts near the screen have theirs on the page
export default function List(props: IListProps): JSX.Element {
  const isGrid = props.settings?.isGrid ?? false;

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

    const parts: Array<JSX.Element> = [];
    for (let start = 0; start < props.items.length; start += Constants.ListPartLength) {
      const partItems = props.items.slice(start, start + Constants.ListPartLength);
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
      {props.settings ? <ListToolbar settings={props.settings} /> : <></>}
      {renderItems()}
    </>
  );
}
