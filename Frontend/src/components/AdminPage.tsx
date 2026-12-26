import type { JSX } from "react";
import type IAdminPageProps from "../interface/IAdminPageProps";
import List from "./list/List";

// What the pages under Manage share: a title with a line below it, and a list
export default function AdminPage(props: IAdminPageProps): JSX.Element {
  return (
    <div className="admin-page">
      <header>
        <h1>{props.title}</h1>
        <p className="lead">{props.lead}</p>
      </header>
      {props.children}
      {props.listTitle ? <h2>{props.listTitle}</h2> : <></>}
      <List items={props.items} emptyText={props.emptyText} onRemove={props.onRemove} />
    </div>
  );
}
