import { useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import UserContextModel from "../../src/models/UserContextModel";
import type UserData from "../../src/models/UserData";
import { UserContext } from "../../src/utilities/Contexts";

// The pieces renderAt (Rendering.tsx) wraps a page in. They are in a file of their own, because a file that exports
// functions as well as components fails the react-refresh lint rule

// The user as state in UserContext, as App keeps it, so a login (setUser) re-renders the page
export function UserState(props: { initialUser?: UserData; children: ReactNode }): ReactNode {
  const [user, setUser] = useState<UserData | undefined>(props.initialUser);
  return <UserContext.Provider value={new UserContextModel(user, setUser)}>{props.children}</UserContext.Provider>;
}

// The router's current path and query, for the tests to read
export function CurrentLocation(): ReactNode {
  const location = useLocation();
  return <output data-testid="location">{location.pathname + location.search}</output>;
}
