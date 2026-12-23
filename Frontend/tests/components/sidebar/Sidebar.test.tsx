// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { JSX } from "react";
import { Route } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LoginChecker from "../../../src/auth/LoginChecker";
import Sidebar from "../../../src/components/sidebar/Sidebar";
import FileDirectoryData from "../../../src/models/FileDirectoryData";
import type UserData from "../../../src/models/UserData";
import LogTools from "../../../src/tools/LogTools";
import { CategoryContext } from "../../../src/utilities/Contexts";
import UploadStore from "../../../src/utilities/UploadStore";
import { backendUrl, setUpFakeBackend } from "../../common/FakeBackend";
import { answerLibrary, category } from "../../common/Library";
import { catchNotifications } from "../../common/Notifications";
import { loggedInUser, renderAt } from "../../common/Rendering";
import { setUpVisibleSidebar } from "../../common/Sidebar";
import { fileOfSize, sentFiles, setUpFakeUploads } from "../../common/Uploads";
import { requests, type Answer } from "../../mocks/AxiosMock";
import { setUpFakePopovers } from "../../mocks/PopoverMock";
import { scrolledToElements, setUpFakeScrolling } from "../../mocks/ScrollMock";

setUpFakeBackend();
setUpFakePopovers();
setUpFakeScrolling();
setUpVisibleSidebar();
setUpFakeUploads();

beforeEach(catchNotifications);

afterEach(cleanup);

const logoutUrl = `${backendUrl}/Account/Logout`;

const categories = [category("Music", 30), category("Family videos", 4)].map((item) => new FileDirectoryData(item));

function sidebar(onDrawerToggle: (isOpen: boolean) => void = () => {}): JSX.Element {
  return (
    <CategoryContext.Provider value={categories}>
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
        <Route path="*" element={sidebar()} />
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
    ["/security", /^Security$/],
    ["/files/Music", /^Music/],
    ["/files/Family%20videos/2024", /^2024/],
  ])("marks at %s only %s as the current page, and scrolls to it", async (path, label) => {
    renderSidebarAt(path, loggedInUser("Admin"));

    const link = await screen.findByRole("link", { name: label });
    expect(screen.getByRole("link", { current: "page" })).toBe(link);
    await waitFor(() => expect(scrolledToElements).toEqual([link]));
  });

  it("shows the file directories of the category being browsed only", async () => {
    renderSidebarAt("/files/Family%20videos");
    expect(await screen.findByRole("link", { name: /^2024/ })).toBeDefined();

    await userEvent.click(screen.getByRole("link", { name: /^Music/ }));
    expect(screen.queryByRole("link", { name: /^2024/ })).toBeNull();
  });

  it("shows the Manage part to an admin only", () => {
    renderSidebarAt("/files", loggedInUser("Admin"));
    expect(screen.getByRole("link", { name: "Security" }).getAttribute("href")).toBe("/security");
    cleanup();

    renderSidebarAt("/files", loggedInUser("Family"));
    expect(screen.queryByRole("link", { name: "Security" })).toBeNull();
    expect(screen.queryByText("Manage")).toBeNull();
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

  it("ends the uploads, and leaves nothing of them to the next account", async () => {
    renderSidebarAt("/files", loggedInUser());
    UploadStore.add([fileOfSize(3, "a.mp4"), fileOfSize(3, "b.mp4")], "Music");

    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));

    expect(await screen.findByText("Login page")).toBeDefined();
    expect(sentFiles.map((file) => file.signal.aborted)).toEqual([true]);
    expect(UploadStore.getSnapshot()).toEqual([]);
  });

  it("stays on the page when the backend can't log out", async () => {
    renderSidebarAt("/files", loggedInUser(), { status: 500, data: { error: "An unexpected error occurred." } });

    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));

    expect(LogTools.setErrorNotification).toHaveBeenCalledWith("An unexpected error occurred.");
    expect(LogTools.setSuccessNotification).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeDefined();
  });
});
