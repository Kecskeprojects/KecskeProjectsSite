// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import App from "../src/App";
import { setUpFakeBackend } from "./common/FakeBackend";
import { restoreSetNotification } from "./common/Notifications";
import { answerEveryRequestWith } from "./mocks/AxiosMock";

setUpFakeBackend();

afterEach(() => {
  cleanup();
  restoreSetNotification();
  window.history.replaceState(null, "", "/");
});

// App asks the backend once who is logged in, then routes through its real BrowserRouter
function openApp(path: string, account?: { accountId: number; userName: string; roles: Array<string> }): void {
  if (account) {
    answerEveryRequestWith(200, { content: account });
  } else {
    answerEveryRequestWith(401, { error: "You are not logged in!" });
  }

  window.history.replaceState(null, "", path);
  render(<App />);
}

const admin = { accountId: 1, userName: "kecske", roles: ["Admin"] };
const familyMember = { accountId: 2, userName: "anna", roles: ["Family"] };

describe("App", () => {
  it("shows a visitor who isn't logged in the login page", async () => {
    openApp("/");

    expect(await screen.findByRole("heading", { name: "Login" })).toBeDefined();
    expect(window.location.pathname).toBe("/login");
  });

  it("shows an admin the Security page", async () => {
    openApp("/security", admin);

    expect(await screen.findByRole("button", { name: "Add My IP" })).toBeDefined();
    expect(window.location.pathname).toBe("/security");
  });

  it("sends an account without the Admin role from the Security page to the home page", async () => {
    openApp("/security", familyMember);

    expect(await screen.findByText("Home Page")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Add My IP" })).toBeNull();
    expect(window.location.pathname).toBe("/");
  });

  it("sends an address that matches no page to the home page", async () => {
    openApp("/no/such/page", familyMember);

    expect(await screen.findByText("Home Page")).toBeDefined();
    expect(window.location.pathname).toBe("/");
  });

  it("sends a logged-in account from the login page to the home page", async () => {
    openApp("/login", familyMember);

    expect(await screen.findByText("Home Page")).toBeDefined();
    expect(window.location.pathname).toBe("/");
  });
});
