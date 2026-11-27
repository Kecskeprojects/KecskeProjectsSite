// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Route } from "react-router-dom";
import RoleChecker from "../../src/auth/RoleChecker";
import UserData from "../../src/models/UserData";
import { loggedInUser, renderAt } from "../common/Rendering";

afterEach(cleanup);

function renderSecurityPageFor(roles: Array<string> | undefined, user?: UserData): void {
  renderAt(
    "/security",
    <>
      <Route element={<RoleChecker roles={roles} />}>
        <Route path="/security" element={<p>Security page</p>} />
      </Route>
      <Route path="/" element={<p>Home page</p>} />
    </>,
    user,
  );
}

// The backend checks the role too; this keeps the page from showing an account what it can't use
describe("RoleChecker", () => {
  it("shows the page to an account with one of the roles", () => {
    renderSecurityPageFor(["Admin"], loggedInUser("Family", "Admin"));

    expect(screen.getByText("Security page")).toBeDefined();
  });

  it("sends an account without the role to the home page", () => {
    renderSecurityPageFor(["Admin"], loggedInUser("Family"));

    expect(screen.getByText("Home page")).toBeDefined();
    expect(screen.getByTestId("location").textContent).toBe("/");
  });

  it("sends a visitor who isn't logged in to the home page", () => {
    renderSecurityPageFor(["Admin"]);

    expect(screen.getByTestId("location").textContent).toBe("/");
  });

  it("lets every logged-in account in when no roles are required", () => {
    renderSecurityPageFor(undefined, loggedInUser());

    expect(screen.getByText("Security page")).toBeDefined();
  });
});
