// @vitest-environment jsdom
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { JSX } from "react";
import { Route } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LoginChecker from "../../../src/auth/LoginChecker";
import Sidebar from "../../../src/components/sidebar/Sidebar";
import type ICategoryJson from "../../../src/interface/ICategoryJson";
import type UserData from "../../../src/models/UserData";
import LogTools from "../../../src/tools/LogTools";
import { backendUrl, setUpFakeBackend } from "../../common/FakeBackend";
import { answerLibrary, category } from "../../common/Library";
import { catchNotifications } from "../../common/Notifications";
import { loggedInUser, renderAt } from "../../common/Rendering";
import { setUpVisibleSidebar } from "../../common/Sidebar";
import { requests, type Answer } from "../../mocks/AxiosMock";
import { setUpFakePopovers } from "../../mocks/PopoverMock";
import { scrolledToElements, setUpFakeScrolling } from "../../mocks/ScrollMock";

setUpFakeBackend();
setUpFakePopovers();
setUpFakeScrolling();
setUpVisibleSidebar();

beforeEach(catchNotifications);

afterEach(cleanup);

const logoutUrl = `${backendUrl}/Account/Logout`;

const categories: Array<ICategoryJson> = [category("Music"), category("videos", "Family videos")];

function sidebar(onDrawerToggle: (isOpen: boolean) => void = () => {}): JSX.Element {
  return <Sidebar isFolded={false} onFoldClick={() => {}} isDrawerOpen={false} onDrawerToggle={onDrawerToggle} />;
}

// Once the categories have arrived
async function renderSidebarAt(
  path: string,
  user: UserData = loggedInUser(),
  logoutAnswer: Answer = { status: 200, data: {} },
): Promise<void> {
  answerLibrary(categories, { videos: ["2024"] }, () => logoutAnswer);
  renderAt(
    path,
    <>
      <Route element={<LoginChecker />}>
        <Route path="*" element={sidebar()} />
      </Route>
      <Route path="/login" element={<p>Login page</p>} />
    </>,
    user,
  );
  await screen.findByRole("link", { name: "Music" });
}

describe("Sidebar", () => {
  it("links to every category, under its display name", async () => {
    await renderSidebarAt("/");

    expect(screen.getByRole("link", { name: "Music" }).getAttribute("href")).toBe("/files/Music");
    expect(screen.getByRole("link", { name: "Family videos" }).getAttribute("href")).toBe("/files/videos");
  });

  it.each([
    ["/", "Everything"],
    ["/security", "Security"],
    ["/files/Music", "Music"],
    ["/files/videos/2024", "2024"],
  ])("marks at %s only %s as the current page, and scrolls to it", async (path, label) => {
    await renderSidebarAt(path, loggedInUser("Admin"));

    const link = await screen.findByRole("link", { name: label });
    expect(screen.getByRole("link", { current: "page" })).toBe(link);
    await waitFor(() => expect(scrolledToElements).toEqual([link]));
  });

  it("shows the file directories of the category being browsed only", async () => {
    await renderSidebarAt("/files/videos");
    expect(await screen.findByRole("link", { name: "2024" })).toBeDefined();

    await userEvent.click(screen.getByRole("link", { name: "Music" }));
    expect(screen.queryByRole("link", { name: "2024" })).toBeNull();
  });

  it("shows the Manage part to an admin only", async () => {
    await renderSidebarAt("/", loggedInUser("Admin"));
    expect(screen.getByRole("link", { name: "Security" }).getAttribute("href")).toBe("/security");
    cleanup();

    await renderSidebarAt("/", loggedInUser("Family"));
    expect(screen.queryByRole("link", { name: "Security" })).toBeNull();
    expect(screen.queryByText("Manage")).toBeNull();
  });

  it("shows who is logged in, with the roles", async () => {
    await renderSidebarAt("/", loggedInUser("Admin", "Family"));

    expect(screen.getByText("kecske")).toBeDefined();
    expect(screen.getByText("Admin · Family")).toBeDefined();
  });

  // The list is inside the sidebar, and React passes its event on
  it("tells when the drawer opens, but not when the theme list does", async () => {
    const onDrawerToggle = vi.fn();
    answerLibrary([]);
    renderAt("/", <Route path="/" element={sidebar(onDrawerToggle)} />, loggedInUser());

    await userEvent.click(screen.getByTitle(/^Theme: /));
    expect(onDrawerToggle).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Open the full sidebar" }));
    expect(onDrawerToggle).toHaveBeenCalledExactlyOnceWith(true);
  });
});

describe("Sign out", () => {
  it("logs out and goes to the login page", async () => {
    await renderSidebarAt("/", loggedInUser(), { status: 200, data: { message: "You have been logged out!" } });

    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));

    expect(await screen.findByText("Login page")).toBeDefined();
    expect(requests.filter((request) => request.url === logoutUrl).map((request) => request.method)).toEqual(["post"]);
    expect(LogTools.setSuccessNotification).toHaveBeenCalledWith("You have been logged out!");
  });

  it("stays on the page when the backend can't log out", async () => {
    await renderSidebarAt("/", loggedInUser(), { status: 500, data: { error: "Something went wrong!" } });

    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));

    expect(LogTools.setErrorNotification).toHaveBeenCalledWith("Something went wrong!");
    expect(LogTools.setSuccessNotification).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeDefined();
  });
});
