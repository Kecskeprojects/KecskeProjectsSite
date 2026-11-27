// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Route } from "react-router-dom";
import LoginChecker from "../../src/auth/LoginChecker";
import { loggedInUser, renderAt } from "../common/Rendering";

afterEach(cleanup);

const routes = (
  <>
    <Route element={<LoginChecker />}>
      <Route path="/files" element={<p>Files page</p>} />
    </Route>
    <Route path="/login" element={<p>Login page</p>} />
  </>
);

describe("LoginChecker", () => {
  it("shows the page to a logged-in account", () => {
    renderAt("/files", routes, loggedInUser());

    expect(screen.getByText("Files page")).toBeDefined();
  });

  // Replacing the entry, so the browser's Back button doesn't lead to the page that sent the visitor away
  it("sends a visitor who isn't logged in to the login page", () => {
    renderAt("/files", routes);

    expect(screen.getByText("Login page")).toBeDefined();
    expect(screen.getByTestId("location").textContent).toBe("/login");
  });
});
