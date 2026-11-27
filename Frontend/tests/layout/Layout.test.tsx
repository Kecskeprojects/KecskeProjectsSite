// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Route } from "react-router-dom";
import Layout from "../../src/layout/Layout";
import UserData from "../../src/models/UserData";
import { loggedInUser, renderAt } from "../common/Rendering";

afterEach(cleanup);

function renderHomeFor(user: UserData): void {
  renderAt(
    "/",
    <Route path="/" element={<Layout />}>
      <Route index element={<p>Home page</p>} />
    </Route>,
    user,
  );
}

describe("Layout", () => {
  it("shows an admin the link to the Security page", () => {
    renderHomeFor(loggedInUser("Admin"));

    expect(screen.getByRole("link", { name: "Security" }).getAttribute("href")).toBe("/security");
    expect(screen.getByText("Home page")).toBeDefined();
  });

  it("shows no Security link to other accounts", () => {
    renderHomeFor(loggedInUser("Family"));

    expect(screen.queryByRole("link", { name: "Security" })).toBeNull();
    expect(screen.getByText("Home page")).toBeDefined();
  });
});
