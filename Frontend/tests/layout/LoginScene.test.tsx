// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { Link, Route } from "react-router-dom";
import LoginScene from "../../src/layout/LoginScene";
import { loggedInUser, renderAt } from "../common/Rendering";

const routes = (
  <>
    <Route element={<LoginScene />}>
      <Route path="/login" element={<Link to="/register">Create an account</Link>} />
      <Route path="/register" element={<p>Register page</p>} />
    </Route>
    <Route path="/" element={<p>Home page</p>} />
  </>
);

afterEach(cleanup);

describe("LoginScene", () => {
  it("shows the page inside the scene's card", () => {
    renderAt("/register", routes);

    expect(screen.getByText("Register page").closest(".login-card")).not.toBeNull();
  });

  it("sends an account that is logged in already to the home page", () => {
    renderAt("/login", routes, loggedInUser());

    expect(screen.getByText("Home page")).toBeDefined();
    expect(screen.getByTestId("location").textContent).toBe("/");
  });

  // A new element would play the intro again on every switch
  it("keeps the same scene when the page in it changes", async () => {
    renderAt("/login", routes);
    const scene = screen.getByRole("main");

    await userEvent.click(screen.getByRole("link", { name: "Create an account" }));

    expect(screen.getByText("Register page")).toBeDefined();
    expect(screen.getByRole("main")).toBe(scene);
  });
});
