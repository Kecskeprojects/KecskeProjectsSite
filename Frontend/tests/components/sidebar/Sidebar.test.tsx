// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { JSX } from "react";
import { Link, Route } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LoginChecker from "../../../src/auth/LoginChecker";
import Sidebar from "../../../src/components/sidebar/Sidebar";
import Constants from "../../../src/enum/Constants";
import RegistrationStatusEnum from "../../../src/enum/RegistrationStatusEnum";
import CategoryContextModel from "../../../src/models/CategoryContextModel";
import FileDirectoryData from "../../../src/models/FileDirectoryData";
import type UserData from "../../../src/models/UserData";
import LogTools from "../../../src/tools/LogTools";
import { CategoryContext } from "../../../src/utilities/Contexts";
import { answerAccounts, userAccount } from "../../common/Accounts";
import { backendUrl, setUpFakeBackend } from "../../common/FakeBackend";
import { answerLibrary, category } from "../../common/Library";
import { catchNotifications } from "../../common/Notifications";
import { loggedInUser, renderAt } from "../../common/Rendering";
import { setUpVisibleSidebar } from "../../common/Sidebar";
import { answer, requests, type Answer } from "../../mocks/AxiosMock";
import { setUpFakePopovers } from "../../mocks/PopoverMock";
import { scrolledToElements, setUpFakeScrolling } from "../../mocks/ScrollMock";

setUpFakeBackend();
setUpFakePopovers();
setUpFakeScrolling();
setUpVisibleSidebar();

beforeEach(catchNotifications);

afterEach(cleanup);

const logoutUrl = `${backendUrl}/Account/Logout`;

const categories = [category("Music", 30), category("Family videos", 4)].map((item) => new FileDirectoryData(item));

function sidebar(onDrawerToggle: (isOpen: boolean) => void = () => {}): JSX.Element {
  return (
    <CategoryContext.Provider value={new CategoryContextModel(categories)}>
      <Sidebar isFolded={false} onFoldClick={() => {}} isDrawerOpen={false} onDrawerToggle={onDrawerToggle} />
    </CategoryContext.Provider>
  );
}

function renderSidebarAt(
  path: string,
  user: UserData = loggedInUser(),
  logoutAnswer: Answer = { status: 200, data: {} },
): void {
  answerLibrary([], { "Family videos": ["2024"] }, () => logoutAnswer);
  renderAt(
    path,
    <>
      <Route element={<LoginChecker />}>
        <Route element={sidebar()}>
          <Route path="/files/*" element={<></>} />
          <Route path="*" element={<></>} />
        </Route>
      </Route>
      <Route path="/login" element={<p>Login page</p>} />
    </>,
    user,
  );
}

describe("Sidebar", () => {
  it("links to every category, with the number of items in it", () => {
    renderSidebarAt("/files");

    const music = screen.getByRole("link", { name: /^Music/ });
    expect(music.getAttribute("href")).toBe("/files/Music");
    expect(within(music).getByText("30")).toBeDefined();

    const familyVideos = screen.getByRole("link", { name: /^Family videos/ });
    expect(familyVideos.getAttribute("href")).toBe("/files/Family%20videos");
    expect(within(familyVideos).getByText("4")).toBeDefined();
  });

  it.each([
    ["/files", /^Categories$/],
    ["/user-accounts", /^User accounts$/],
    ["/file-directories", /^Shared folders$/],
    ["/firewall/whitelist", /^Firewall$/],
    ["/firewall/blocklist", /^Firewall$/],
    ["/funds", /^Funds$/],
    ["/files/Music", /^Music/],
    ["/files/Family%20videos/2024", /^2024/],
  ])("marks at %s only %s as the current page, and scrolls to it", async (path, label) => {
    renderSidebarAt(path, loggedInUser("Admin"));

    const link = await screen.findByRole("link", { name: label });
    expect(screen.getByRole("link", { current: "page" })).toBe(link);
    await waitFor(() => expect(scrolledToElements).toEqual([link]));
  });

  it("marks the account's name as the current page on its profile", () => {
    renderSidebarAt("/profile", loggedInUser("Family"));

    const link = screen.getByRole("link", { current: "page" });
    expect(link.textContent).toContain("kecske");
    expect(link.getAttribute("href")).toBe("/profile");
  });

  it("shows the file directories of the category being browsed only", async () => {
    renderSidebarAt("/files/Family%20videos");
    expect(await screen.findByRole("link", { name: /^2024/ })).toBeDefined();

    await userEvent.click(screen.getByRole("link", { name: /^Music/ }));
    expect(screen.queryByRole("link", { name: /^2024/ })).toBeNull();
  });

  it("shows the Manage part to an admin only", () => {
    renderSidebarAt("/files", loggedInUser("Admin"));
    expect(screen.getByRole("link", { name: "User accounts" }).getAttribute("href")).toBe("/user-accounts");
    expect(screen.getByRole("link", { name: "Firewall" }).getAttribute("href")).toBe("/firewall/whitelist");
    cleanup();

    renderSidebarAt("/files", loggedInUser("Family"));
    expect(screen.queryByRole("link", { name: "Firewall" })).toBeNull();
    expect(screen.queryByText("Manage")).toBeNull();
  });

  const waitingCount = (): string | undefined => screen.getByRole("link", { name: /^User accounts/ }).querySelector(".count")?.textContent;

  it("shows an admin how many accounts wait for approval, and nothing when none does", async () => {
    let accounts = [userAccount(3, "zoli", RegistrationStatusEnum.Waiting), userAccount(4, "laci", RegistrationStatusEnum.Waiting), userAccount(2, "anna", RegistrationStatusEnum.Approved)];
    answer((config) => answerAccounts(accounts)(config));
    renderAt("/user-accounts?account=3", <Route path="*" element={<>{sidebar()}<Link to="/user-accounts">Close the account</Link></>} />, loggedInUser("Admin"));
    await waitFor(() => expect(waitingCount()).toBe("2"));

    accounts = [userAccount(2, "anna", RegistrationStatusEnum.Approved)];
    await userEvent.click(screen.getByRole("link", { name: "Close the account" }));

    await waitFor(() => expect(waitingCount()).toBeUndefined());
  });

  it("keeps the number of waiting accounts when the next request fails", async () => {
    const isFirst = (): boolean => requests.filter((request) => request.url?.endsWith("/GetUsers")).length === 1;
    const accounts = [userAccount(3, "zoli", RegistrationStatusEnum.Waiting)];
    answer((config) => (isFirst() ? answerAccounts(accounts)(config) : { status: 500 }));
    renderAt("/user-accounts?account=3", <Route path="*" element={<>{sidebar()}<Link to="/user-accounts">Close the account</Link></>} />, loggedInUser("Admin"));
    await waitFor(() => expect(waitingCount()).toBe("1"));

    await userEvent.click(screen.getByRole("link", { name: "Close the account" }));

    await waitFor(() => expect(LogTools.setErrorNotification).toHaveBeenCalled());
    expect(waitingCount()).toBe("1");
  });

  it("asks for the accounts only as an admin", async () => {
    renderSidebarAt("/files/Family%20videos", loggedInUser("Family"));

    await screen.findByRole("link", { name: /^2024/ });
    expect(requests.filter((request) => request.url?.endsWith("/GetUsers"))).toEqual([]);
  });

  it("shows who is logged in, with the roles", () => {
    renderSidebarAt("/files", loggedInUser("Admin", "Family"));

    expect(screen.getByText("kecske")).toBeDefined();
    expect(screen.getByText("Admin · Family")).toBeDefined();
  });

  // The list is inside the sidebar, and React passes its event on
  it("tells when the drawer opens, but not when the theme list does", async () => {
    const onDrawerToggle = vi.fn();
    answerLibrary([]);
    renderAt("/files", <Route path="/files" element={sidebar(onDrawerToggle)} />, loggedInUser());

    await userEvent.click(screen.getByTitle(/^Theme: /));
    expect(onDrawerToggle).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Open the full sidebar" }));
    expect(onDrawerToggle).toHaveBeenCalledExactlyOnceWith(true);
  });
});

describe("Sign out", () => {
  it("logs out and goes to the login page", async () => {
    renderSidebarAt("/files", loggedInUser(), { status: 200, data: { message: "You have been logged out!" } });

    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));

    expect(await screen.findByText("Login page")).toBeDefined();
    expect(requests.filter((request) => request.url === logoutUrl).map((request) => request.method)).toEqual(["post"]);
    expect(LogTools.setSuccessNotification).toHaveBeenCalledWith("You have been logged out!");
  });

  it.each<[string, unknown, string]>([
    ["with a text", { error: "An unexpected error occurred." }, "An unexpected error occurred."],
    ["without a text", "", Constants.UnexpectedError],
  ])("stays on the page when the backend can't log out, %s", async (_, data, error) => {
    renderSidebarAt("/files", loggedInUser(), { status: 500, data });

    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));

    expect(LogTools.setErrorNotification).toHaveBeenCalledWith(error);
    expect(LogTools.setSuccessNotification).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeDefined();
  });
});
