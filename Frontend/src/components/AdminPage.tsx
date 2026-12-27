import type { JSX, ReactNode } from "react";
import type IListItem from "../interface/list/IListItem";
import List from "./list/List";

// What the pages under Manage share: a title with a line below it, and a list
export default function AdminPage(props: {
  title: string;
  lead: string;
  // Shown between the title and the list
  children?: ReactNode;
  listTitle?: string;
  items?: Array<IListItem>;
  emptyText: string;
  // Gives each item a button to remove it
  onRemove?: (item: IListItem) => void;
}): JSX.Element {
  return (
    <div className="admin-page">
      <header>
        <h1>{props.title}</h1>
        <p className="lead">{props.lead}</p>
      </header>
      {props.children}
      {props.listTitle ? <h2>{props.listTitle}</h2> : null}
      <List items={props.items} emptyText={props.emptyText} onRemove={props.onRemove} />
    </div>
  );
}
