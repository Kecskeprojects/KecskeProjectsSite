// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import Constants from "../src/enum/Constants";
import EnvironmentTools from "../src/tools/EnvironmentTools";
import { backendUrl, setUpFakeBackend } from "./common/FakeBackend";
import { clearNotifications } from "./common/Notifications";
import { answerEveryRequestWith, requests } from "./mocks/AxiosMock";
import { setUpFakeIntersections } from "./mocks/IntersectionMock";
import { setUpFakePopovers } from "./mocks/PopoverMock";
import { setUpFakeScrolling } from "./mocks/ScrollMock";

setUpFakeBackend();
setUpFakePopovers();
setUpFakeScrolling();
setUpFakeIntersections();

afterEach(() => {
  cleanup();
  clearNotifications();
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

// The startup effect used to run again whenever the user changed: every answer set a new UserData, which ran it again, so
// the request went out in a loop (for a visitor who isn't logged in even with the old "already logged in" check). It runs
// once, when App starts. A loop goes on after the page shows, so this waits a moment before counting: outside act, because
// inside it React would keep working through a loop's updates and the test would only time out, without the count
async function expectOneUserStateRequest(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 100));

  const userStateUrl = `${backendUrl}${Constants.GetUserStateEndpoint}`;
  expect(requests.filter((request) => request.url === userStateUrl)).toHaveLength(1);
}

describe("App", () => {
  it("asks the backend once who is logged in, for a visitor who isn't logged in", async () => {
    openApp("/");

    await screen.findByRole("heading", { name: "Welcome back" });
    await expectOneUserStateRequest();
  });

  it("asks the backend once who is logged in, for a logged-in account", async () => {
    openApp("/", familyMember);

    await screen.findByRole("heading", { name: "Categories" });
    await expectOneUserStateRequest();
  });

  // Not the loading sign for ever
  it("shows the login page with the reason when a setting is missing", async () => {
    vi.spyOn(EnvironmentTools, "getBackendRoute").mockImplementation(() => {
      throw Error("Backend route parameter is incorrect!");
    });

    render(<App />);

    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeDefined();
    expect(await screen.findByText("Backend route parameter is incorrect!")).toBeDefined();
  });

  it("shows a visitor who isn't logged in the login page", async () => {
    openApp("/");

    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeDefined();
    expect(window.location.pathname).toBe("/login");
  });

  it.each([
    ["/register", "Join the library"],
    ["/reset-password", "Forgot your password?"],
  ])("opens %s without a login", async (path, title) => {
    openApp(path);

    expect(await screen.findByRole("heading", { name: title })).toBeDefined();
    expect(window.location.pathname).toBe(path);
  });

  it.each([
    ["/firewall/whitelist", "Firewall"],
    ["/firewall/blocklist", "Firewall"],
    ["/user-accounts", "User accounts"],
    ["/file-directories", "Shared folders"],
  ])("shows %s only to an admin, and sends others to the library", async (path, title) => {
    openApp(path, admin);
    expect(await screen.findByRole("heading", { name: title })).toBeDefined();
    expect(window.location.pathname).toBe(path);
    cleanup();

    openApp(path, familyMember);
    expect(await screen.findByRole("heading", { name: "Categories" })).toBeDefined();
    expect(screen.queryByRole("heading", { name: title })).toBeNull();
    expect(window.location.pathname).toBe("/files");
  });

  it("leads any account from a phone's avatar to its profile", async () => {
    openApp("/files", familyMember);

    await userEvent.click(await screen.findByRole("link", { name: "My profile" }));

    expect(await screen.findByRole("heading", { name: "anna" })).toBeDefined();
    expect(window.location.pathname).toBe("/profile");
  });

  it("leads from the whitelist to the blocklist and back through the tabs", async () => {
    openApp("/firewall/whitelist", admin);
    expect(await screen.findByRole("heading", { name: "Allowed now" })).toBeDefined();
    expect(currentTab()).toBe("Whitelist");

    await userEvent.click(within(tabs()).getByRole("link", { name: "Blocklist" }));
    expect(await screen.findByRole("heading", { name: "Blocked now" })).toBeDefined();
    expect(window.location.pathname).toBe("/firewall/blocklist");
    expect(currentTab()).toBe("Blocklist");

    await userEvent.click(within(tabs()).getByRole("link", { name: "Whitelist" }));
    expect(await screen.findByRole("heading", { name: "Allowed now" })).toBeDefined();
    expect(window.location.pathname).toBe("/firewall/whitelist");

    function tabs(): HTMLElement {
      return screen.getByRole("navigation", { name: "Firewall" });
    }

    function currentTab(): string | null {
      return within(tabs()).getByRole("link", { current: "page" }).textContent;
    }
  });

  it("sends an address that matches no page to the library", async () => {
    openApp("/no/such/page", familyMember);

    expect(await screen.findByRole("heading", { name: "Categories" })).toBeDefined();
    expect(window.location.pathname).toBe("/files");
  });

  it("sends a logged-in account from the login page to the library", async () => {
    openApp("/login", familyMember);

    expect(await screen.findByRole("heading", { name: "Categories" })).toBeDefined();
    expect(window.location.pathname).toBe("/files");
  });
});
