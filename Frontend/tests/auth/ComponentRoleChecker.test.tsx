// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Route } from "react-router-dom";
import ComponentRoleChecker from "../../src/auth/ComponentRoleChecker";
import UserData from "../../src/models/UserData";
import { loggedInUser, renderAt } from "../common/Rendering";

afterEach(cleanup);

function renderAdminButtonFor(user?: UserData): void {
  renderAt(
    "/",
    <Route
      path="/"
      element={
        <div>
          <p>Page</p>
          <ComponentRoleChecker roles={["Admin"]}>
            <button type="button">Admin button</button>
          </ComponentRoleChecker>
        </div>
      }
    />,
    user,
  );
}

describe("ComponentRoleChecker", () => {
  it("shows its content to an account with the role", () => {
    renderAdminButtonFor(loggedInUser("Admin"));

    expect(screen.getByRole("button", { name: "Admin button" })).toBeDefined();
  });

  it.each([
    ["an account without the role", loggedInUser("Family")],
    ["a visitor who isn't logged in", undefined],
  ])("hides its content from %s and leaves the rest of the page", (_, user) => {
    renderAdminButtonFor(user);

    expect(screen.queryByRole("button", { name: "Admin button" })).toBeNull();
    expect(screen.getByText("Page")).toBeDefined();
  });
});
