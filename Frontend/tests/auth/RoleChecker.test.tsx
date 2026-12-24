// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Route } from "react-router-dom";
import RoleChecker from "../../src/auth/RoleChecker";
import UserData from "../../src/models/UserData";
import { loggedInUser, renderAt } from "../common/Rendering";

afterEach(cleanup);

function renderFirewallPageFor(roles: Array<string> | undefined, user?: UserData): void {
  renderAt(
    "/firewall/whitelist",
    <>
      <Route element={<RoleChecker roles={roles} />}>
        <Route path="/firewall/whitelist" element={<p>Firewall page</p>} />
      </Route>
      <Route path="/" element={<p>Home page</p>} />
    </>,
    user,
  );
}

// The backend checks the role too; this keeps the page from showing an account what it can't use
describe("RoleChecker", () => {
  it("shows the page to an account with one of the roles", () => {
    renderFirewallPageFor(["Admin"], loggedInUser("Family", "Admin"));

    expect(screen.getByText("Firewall page")).toBeDefined();
  });

  it("sends an account without the role to the home page", () => {
    renderFirewallPageFor(["Admin"], loggedInUser("Family"));

    expect(screen.getByText("Home page")).toBeDefined();
    expect(screen.getByTestId("location").textContent).toBe("/");
  });

  it("sends a visitor who isn't logged in to the home page", () => {
    renderFirewallPageFor(["Admin"]);

    expect(screen.getByTestId("location").textContent).toBe("/");
  });

  it("lets every logged-in account in when no roles are required", () => {
    renderFirewallPageFor(undefined, loggedInUser());

    expect(screen.getByText("Firewall page")).toBeDefined();
  });
});
