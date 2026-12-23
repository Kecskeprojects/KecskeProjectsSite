import { useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import List from "../../src/components/list/List";
import useListSettings from "../../src/hooks/useListSettings";
import type IListItem from "../../src/interface/list/IListItem";
import type ISortOption from "../../src/interface/list/ISortOption";
import UserContextModel from "../../src/models/UserContextModel";
import type UserData from "../../src/models/UserData";
import { UserContext } from "../../src/utilities/Contexts";

// The pieces renderAt (Rendering.tsx) wraps a page in, and pages for the tests. They are in a file of their own, because a
// file that exports functions as well as components fails the react-refresh lint rule

// The user as state in UserContext, as App keeps it, so a login (setUser) re-renders the page
export function UserState(props: { initialUser?: UserData; children: ReactNode }): ReactNode {
  const [user, setUser] = useState<UserData | undefined>(props.initialUser);
  return <UserContext.Provider value={new UserContextModel(user, setUser)}>{props.children}</UserContext.Provider>;
}

// A page with nothing but a list, whose settings it keeps as every page with one does
export function ListPage(props: { name: string; items?: Array<IListItem>; sortOptions?: Array<ISortOption> }): ReactNode {
  const settings = useListSettings(props.name, props.sortOptions);
  return <List settings={settings} items={props.items && settings.sort(props.items)} emptyText="Nothing here." />;
}

// The router's current path and query, for the tests to read
export function CurrentLocation(): ReactNode {
  const location = useLocation();
  return <output data-testid="location">{location.pathname + location.search}</output>;
}
