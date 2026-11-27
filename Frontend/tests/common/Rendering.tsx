import { render, type RenderResult } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, Routes } from "react-router-dom";
import UserData from "../../src/models/UserData";
import { CurrentLocation, UserState } from "./TestComponents";

// A logged-in account with the given roles
export function loggedInUser(...roles: Array<string>): UserData {
  return new UserData({ accountId: 1, userName: "kecske", roles });
}

// Renders the routes at the path, as App does: the user is state in UserContext, so a login (setUser) re-renders the
// page. No user is nobody logged in. The current path and query are in the element with the test id "location"
export function renderAt(path: string, routes: ReactNode, user?: UserData): RenderResult {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <UserState initialUser={user}>
        <Routes>{routes}</Routes>
      </UserState>
      <CurrentLocation />
    </MemoryRouter>,
  );
}
