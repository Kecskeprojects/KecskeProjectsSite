// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type IFileDirectoryJson from "../../src/interface/json/IFileDirectoryJson";
import type IFileJson from "../../src/interface/json/IFileJson";
import CategoryContextModel from "../../src/models/CategoryContextModel";
import FileDirectoryData from "../../src/models/FileDirectoryData";
import FileDirectory from "../../src/pages/FileDirectory";
import LogTools from "../../src/tools/LogTools";
import { CategoryContext } from "../../src/utilities/Contexts";
import UploadStore from "../../src/utilities/UploadStore";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { answerLibrary, category, file, fileDirectory, requestedFileLists, requestedFileDirectoryLists } from "../common/Library";
import { catchNotifications } from "../common/Notifications";
import { renderAt } from "../common/Rendering";
import { fileOfSize, sentFiles, setUpFakeUploads } from "../common/Uploads";
import { answerEveryRequestWith } from "../mocks/AxiosMock";
import { setUpFakeIntersections } from "../mocks/IntersectionMock";

setUpFakeBackend();
setUpFakeIntersections();
setUpFakeUploads();

beforeEach(() => {
  catchNotifications();
  localStorage.clear();
});

afterEach(cleanup);

// The roles of the last one aren't sent, as to anybody but an admin
const categories = [
  category("Family videos", 4, ["Family", "Friends"]),
  category("Music", 1284),
  { ...category("Pictures"), roles: null },
];

// The answers come first
function renderFileDirectoryAt(address: string): void {
  const page = (
    <CategoryContext.Provider value={new CategoryContextModel(categories.map((item) => new FileDirectoryData(item)))}>
      <FileDirectory />
    </CategoryContext.Provider>
  );
  renderAt(address, <Route path="/files/*" element={page} />);
}

// The category Music with these file directories and files, once they are loaded
async function renderMusic(contents: Array<string | IFileDirectoryJson | IFileJson>): Promise<void> {
  answerLibrary([], { Music: contents });
  renderFileDirectoryAt("/files/Music");
  await screen.findByText(/ items?( ·|$)/, { selector: ".page-banner-text p" });
}

function listedNames(): Array<string | null> {
  return screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
}

describe("the banner", () => {
  it("has the file directory's name, also with a / at the end of the address", () => {
    answerLibrary([], {});
    renderFileDirectoryAt("/files/Music/Live/");

    expect(screen.getByRole("heading", { level: 1, name: "Live" })).toBeDefined();
  });

  it("has the way to the file directory", async () => {
    answerLibrary([], { "Music/Live/100%": ["1. nap"] });
    renderFileDirectoryAt("/files/Music/Live/100%25");

    expect(screen.getByRole("heading", { level: 1, name: "100%" })).toBeDefined();
    expect(await screen.findByText("1 item")).toBeDefined();
    const crumbs = within(screen.getByRole("navigation", { name: "The way to this folder" })).getAllByRole("link");
    expect(crumbs.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Categories", "/files"],
      ["Music", "/files/Music"],
      ["Live", "/files/Music/Live"],
      ["100%", "/files/Music/Live/100%25"],
    ]);
    expect(crumbs.map((link) => link.getAttribute("aria-current"))).toEqual([null, null, null, "page"]);
  });

  it.each([
    ["/files/Family%20videos", "0 items · open to Family, Friends"],
    ["/files/Music", "0 items · open to everyone"],
    ["/files/Pictures", "0 items"],
  ])("says at %s who the category is open to, if it knows", async (address, details) => {
    answerLibrary([]);
    renderFileDirectoryAt(address);

    expect(await screen.findByText(details)).toBeDefined();
  });
});

describe("the list", () => {
  it("links to a file directory, and opens or downloads a file", async () => {
    await renderMusic([fileDirectory("Music/Live", 37), file("Music", "song.mp3", 5 * 1024 ** 2)]);

    expect(listedNames()).toEqual(["Live", "song.mp3"]);
    expect(screen.getByText("37 items")).toBeDefined();
    expect(screen.getByRole("link", { name: /Live/ }).getAttribute("href")).toBe("/files/Music/Live");
    expect(screen.getByText("Audio · 5.0 MB · 2 Dec 2026")).toBeDefined();
    expect(screen.getByRole("link", { name: /^\.mp3 song\.mp3/ }).getAttribute("href")).toBe("/files/Music?file=song.mp3");
    const download = screen.getByRole("link", { name: "Download song.mp3" });
    expect(download.getAttribute("href")).toBe(`${backendUrl}/File/GetSingle/Music?fileName=song.mp3`);
    expect(download.getAttribute("download")).toBe("song.mp3");
  });

  it("has the file directories before the files, the newest first, and another order without asking the backend again", async () => {
    await renderMusic([
      file("Music", "new.mp3", 10, "2026-12-03T10:00:00Z"),
      file("Music", "large.mp3", 99, "2026-12-02T10:00:00Z"),
      fileDirectory("Music/A", 0, "2026-12-01T10:00:00Z"),
      fileDirectory("Music/B", 0, "2026-12-04T10:00:00Z"),
    ]);
    expect(listedNames()).toEqual(["B", "A", "new.mp3", "large.mp3"]);

    await userEvent.click(screen.getByRole("button", { name: "Size" }));

    expect(listedNames()).toEqual(["A", "B", "large.mp3", "new.mp3"]);
    expect([requestedFileDirectoryLists(), requestedFileLists()]).toEqual([["Music"], ["Music"]]);
  });

  it("says when the file directory is empty", async () => {
    await renderMusic([]);

    expect(screen.getByText("This folder is empty.")).toBeDefined();
    expect(screen.getByRole("button", { name: "Upload" })).toBeDefined();
  });

  it("says when the file directory can't be shown, with the backend's reason", async () => {
    answerEveryRequestWith(404, { error: "This file or directory does not exist, or you have no access to it." });
    renderFileDirectoryAt("/files/nothing");

    expect(await screen.findByText("This folder can't be shown.")).toBeDefined();
    expect(LogTools.setErrorNotification).toHaveBeenCalledWith("This file or directory does not exist, or you have no access to it.");
    expect(screen.queryByRole("button", { name: "Upload" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Order" })).toBeNull();
  });
});

describe("after an upload", () => {
  it("shows the new files without being opened again", async () => {
    const contents = [file("Music", "a.mp3")];
    await renderMusic(contents);

    contents.push(file("Music", "b.mp3"));
    UploadStore.add([fileOfSize(3, "b.mp3")], "Music");
    sentFiles[0].finish();

    await waitFor(() => expect(listedNames()).toEqual(["a.mp3", "b.mp3"]));
  });

  // The old list is still right, and better than none
  it("keeps the list when it can't be loaded again", async () => {
    await renderMusic(["Live"]);
    answerEveryRequestWith(500, { error: "An unexpected error occurred." });

    UploadStore.add([fileOfSize(3, "b.mp3")], "Music");
    sentFiles[0].finish();

    // For the file directories and the files
    await waitFor(() => expect(LogTools.setErrorNotification).toHaveBeenCalledTimes(2));
    expect(listedNames()).toEqual(["Live"]);
  });
});
