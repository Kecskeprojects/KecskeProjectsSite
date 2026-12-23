// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Constants from "../../src/enum/Constants";
import Layout from "../../src/layout/Layout";
import FileDirectory from "../../src/pages/FileDirectory";
import UploadStore from "../../src/utilities/UploadStore";
import { setUpFakeBackend } from "../common/FakeBackend";
import { renderFrame } from "../common/Frame";
import { answerLibrary, category, requestedFileDirectoryLists } from "../common/Library";
import { loggedInUser, renderAt } from "../common/Rendering";
import { setUpVisibleSidebar } from "../common/Sidebar";
import { fileOfSize, sentFiles, settleUploads, setUpFakeUploads } from "../common/Uploads";
import { requests } from "../mocks/AxiosMock";
import { setUpFakeIntersections } from "../mocks/IntersectionMock";
import { isPopoverOpen, setUpFakePopovers } from "../mocks/PopoverMock";
import { setUpFakeScrolling } from "../mocks/ScrollMock";

// What the frame does. How it looks in each window is in Layout.browser.test.tsx: without the CSS everything shows here
setUpFakeBackend();
setUpFakePopovers();
setUpFakeScrolling();
setUpFakeIntersections();
setUpVisibleSidebar();
setUpFakeUploads();

beforeEach(() => localStorage.clear());

afterEach(cleanup);

function button(name: string): HTMLElement {
  return screen.getByRole("button", { name });
}

function sidebar(): HTMLElement {
  return screen.getByRole("complementary", { name: "Menu" });
}

function content(): HTMLElement {
  return screen.getByRole("main");
}

// jsdom knows inert only as an attribute
function isOutOfReach(element: HTMLElement): boolean {
  return element.hasAttribute("inert");
}

describe("Layout", () => {
  it("puts the page beside the sidebar", async () => {
    await renderFrame();

    expect(within(content()).getByRole("link", { name: "A card" })).toBeDefined();
    expect(within(sidebar()).getByRole("link", { name: "Categories" })).toBeDefined();
  });

  it("starts every page at its top", async () => {
    await renderFrame();
    expect(window.scrollTo).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole("link", { name: /^Videos/ }));

    expect(screen.getByText("File page")).toBeDefined();
    expect(window.scrollTo).toHaveBeenCalledTimes(2);
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 0);
  });

  // The page would otherwise show the last file directory's list until its own is loaded
  it("makes the page anew for another file directory", async () => {
    answerLibrary([category("Videos")], { Videos: ["2023", "2024"] });
    renderAt(
      "/files/Videos/2023",
      <Route path="/" element={<Layout />}>
        <Route path="files/*" element={<input aria-label="Page" />} />
      </Route>,
      loggedInUser(),
    );
    const firstPage = screen.getByLabelText("Page");

    await userEvent.click(await screen.findByTitle("2024"));
    expect(screen.getByLabelText("Page")).not.toBe(firstPage);
  });

  // Both list what is in it
  it("loads an opened file directory once, for the page and the sidebar", async () => {
    answerLibrary([category("Videos")], { Videos: ["2024"], "Videos/2024": ["Spring"] });
    renderAt(
      "/files/Videos",
      <Route path="/" element={<Layout />}>
        <Route path="files/*" element={<FileDirectory />} />
      </Route>,
      loggedInUser(),
    );
    await userEvent.click(await within(sidebar()).findByTitle("2024"));

    expect(await within(sidebar()).findByTitle("Spring")).toBeDefined();
    expect(await within(content()).findByRole("heading", { level: 3, name: "Spring" })).toBeDefined();
    expect(requestedFileDirectoryLists().filter((path) => path === "Videos/2024")).toHaveLength(1);
  });

  it("folds the sidebar, and remembers it on this device", async () => {
    await renderFrame();

    await userEvent.click(button("Fold the sidebar"));
    expect(button("Unfold the sidebar")).toBeDefined();
    cleanup();

    await renderFrame();
    await userEvent.click(button("Unfold the sidebar"));
    expect(button("Fold the sidebar")).toBeDefined();
    expect(localStorage.getItem(Constants.SidebarFoldedKey)).toBe("false");
  });

  it.each(["Menu", "Open the full sidebar"])("opens the drawer with the %s button, with the page out of reach", async (name) => {
    await renderFrame();
    expect(isOutOfReach(content())).toBe(false);

    await userEvent.click(button(name));
    expect(isPopoverOpen(sidebar())).toBe(true);
    expect(isOutOfReach(content())).toBe(true);

    await userEvent.click(button("Close the full sidebar"));
    expect(isPopoverOpen(sidebar())).toBe(false);
    expect(isOutOfReach(content())).toBe(false);
  });

  it("closes the drawer when a link in it is followed, also to the page it is on", async () => {
    await renderFrame();

    for (const name of [/^Videos/, /^Videos/]) {
      await userEvent.click(button("Menu"));
      expect(isPopoverOpen(sidebar())).toBe(true);

      await userEvent.click(screen.getByRole("link", { name }));
      expect(isPopoverOpen(sidebar())).toBe(false);
    }
  });

  it("shows the uploads on every page, and a category's new number of items after them", async () => {
    await renderFrame("/files/Videos");
    UploadStore.add([fileOfSize(3, "a.mp4")], "Videos");
    expect(await screen.findByRole("button", { name: /^Uploading 1 file/ })).toBeDefined();

    await userEvent.click(within(sidebar()).getByRole("link", { name: "Categories" }));
    expect(button("Uploading 1 file")).toBeDefined();

    answerLibrary([category("Videos", 13)]);
    sentFiles[0].finish();
    await waitFor(() => expect(within(sidebar()).getByRole("link", { name: /^Videos/ }).textContent).toBe("VVideos13"));
    expect(screen.queryByRole("button", { name: /^Uploading/ })).toBeNull();
  });

  // The lists must not load again: without a login that would lead to the login page as an expired one
  it("ends the uploads when it leaves the page, as after a sign-out", async () => {
    await renderFrame("/files/Videos");
    UploadStore.add([fileOfSize(3, "a.mp4"), fileOfSize(3, "b.mp4")], "Videos");
    const requestCount = requests.length;

    cleanup();
    await settleUploads();

    expect(UploadStore.getSnapshot()).toEqual([]);
    expect(sentFiles.map((file) => file.signal.aborted)).toEqual([true]);
    expect(requests).toHaveLength(requestCount);
  });

  it("skips to the page", async () => {
    await renderFrame();

    await userEvent.tab();
    expect(document.activeElement).toBe(button("Skip to the page"));

    await userEvent.keyboard("{Enter}");
    expect(document.activeElement).toBe(content());
  });
});
