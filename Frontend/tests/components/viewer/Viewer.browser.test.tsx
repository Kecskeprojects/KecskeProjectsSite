import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { Route } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import "../../../src/css/index.css";
import type IFileJson from "../../../src/interface/json/IFileJson";
import FileDirectory from "../../../src/pages/FileDirectory";
import FileRouteTools from "../../../src/tools/files/FileRouteTools";
import ThemeStore from "../../../src/utilities/ThemeStore";
import { setUpFakeBackend } from "../../common/FakeBackend";
import { answerLibrary, file, fileDirectory, files } from "../../common/Library";
import { catchNotifications } from "../../common/Notifications";
import { renderAt } from "../../common/Rendering";
import { requests } from "../../mocks/AxiosMock";

// Opened from its file directory's page, as jsdom has no modal dialogs
setUpFakeBackend();

const { getBackendFileAddress } = FileRouteTools;

// One pixel, so no picture is asked for from anywhere
const pixel = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

beforeEach(() => {
  catchNotifications();
  localStorage.clear();
  vi.spyOn(FileRouteTools, "getBackendFileAddress").mockImplementation((path, name) => {
    if (name.endsWith(".jpg")) {
      return pixel;
    }

    return name.startsWith("broken") ? "data:," : getBackendFileAddress(path, name);
  });
});

afterEach(() => {
  cleanup();
  ThemeStore.set("midnight");
});

// By name, as the device remembers, after the file directory "Live"
async function renderMusicAt(address: string, contents: Array<IFileJson>, width = 1200, awaitedText = "Live"): Promise<void> {
  await page.viewport(width, 700);
  localStorage.setItem("list-files-sort", "name");
  localStorage.setItem("list-files-direction", "ascending");
  answerLibrary([], { Music: [fileDirectory("Music/Live", 3), ...contents] }, () => ({
    status: 206,
    data: new TextEncoder().encode("First line\nSecond line").buffer,
  }));
  renderAt(address, <Route path="/files/*" element={<main className="content"><FileDirectory /></main>} />);
  await screen.findByText(awaitedText);
}

const threeFiles = [file("Music", "a.zip"), file("Music", "b.jpg"), file("Music", "c.txt")];

function viewer(): HTMLElement {
  return screen.getByRole("dialog");
}

function openName(): string | null {
  return within(viewer()).getByRole("heading", { level: 2 }).textContent;
}

function button(name: string): HTMLButtonElement {
  return within(viewer()).getByRole<HTMLButtonElement>("button", { name });
}

function upNext(): Array<string | undefined> {
  return [...viewer().querySelectorAll<HTMLElement>(".next-file h3")].map((heading) => heading.textContent);
}

function address(): string | null {
  return screen.getByTestId("location").textContent;
}

async function openFromList(name: string): Promise<void> {
  await userEvent.click(screen.getByRole("heading", { name }));
  await waitFor(() => expect(openName()).toBe(name));
}

describe("opening and closing", () => {
  it("opens a file of the list with its details and the download", async () => {
    await renderMusicAt("/files/Music", threeFiles);
    expect(screen.queryByRole("dialog")).toBeNull();

    await openFromList("b.jpg");

    expect(address()).toBe("/files/Music?file=b.jpg");
    expect(within(viewer()).getByText("Image · 1.0 KB · 2 Dec 2026")).toBeDefined();
    expect(within(viewer()).getByRole("link", { name: "Download" }).getAttribute("download")).toBe("b.jpg");
  });

  // Another step back would leave the list
  it("goes one step back to the list, also after other files were opened in it", async () => {
    await renderMusicAt("/files/Music/Empty", threeFiles, 1200, "This folder is empty.");
    await userEvent.click(screen.getByRole("link", { name: "Music" }));
    await screen.findByRole("heading", { name: "Live" });
    await openFromList("a.zip");
    await userEvent.click(button("Next"));
    await waitFor(() => expect(address()).toBe("/files/Music?file=b.jpg"));

    await userEvent.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(address()).toBe("/files/Music");
  });

  it("opens by its address, and closing leaves the list", async () => {
    await renderMusicAt("/files/Music?file=c.txt", threeFiles);
    expect(openName()).toBe("c.txt");

    await userEvent.click(button("Close"));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(address()).toBe("/files/Music");
  });

  it("shows the list when the file in the address isn't there", async () => {
    await renderMusicAt("/files/Music?file=gone.txt", threeFiles);

    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("the files around it", () => {
  it("are in the order of the list, and the buttons end where it does", async () => {
    await renderMusicAt("/files/Music?file=a.zip", threeFiles);
    expect([button("Previous").disabled, button("Next").disabled]).toEqual([true, false]);
    expect(upNext()).toEqual(["b.jpg", "c.txt"]);

    await userEvent.click(within(viewer()).getByRole("heading", { name: "c.txt" }));

    await waitFor(() => expect(openName()).toBe("c.txt"));
    expect([button("Previous").disabled, button("Next").disabled]).toEqual([false, true]);
    expect(within(viewer()).queryByText("Up next")).toBeNull();
  });

  it("open with the arrow keys, but not with Alt, which goes back in the browser", async () => {
    await renderMusicAt("/files/Music?file=a.zip", threeFiles);

    await userEvent.keyboard("{ArrowLeft}{Alt>}{ArrowRight}{/Alt}");
    expect(openName()).toBe("a.zip");
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(openName()).toBe("b.jpg"));
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(openName()).toBe("c.txt"));
    await userEvent.keyboard("{ArrowRight}{ArrowLeft}");
    await waitFor(() => expect(openName()).toBe("b.jpg"));
  });

  it("are the next twenty of a long list", async () => {
    await renderMusicAt("/files/Music?file=2.txt", files("Music", 500));

    expect(upNext()).toEqual(Array.from({ length: 20 }, (_, index) => `${index + 3}.txt`));
  });
});

describe("the file", () => {
  it("is the picture itself", async () => {
    await renderMusicAt("/files/Music?file=b.jpg", threeFiles);

    expect(within(viewer()).getByRole("img", { name: "b.jpg" }).getAttribute("src")).toBe(pixel);
  });

  it("is its tile when the browser can't show the picture, until the next one", async () => {
    await renderMusicAt("/files/Music?file=broken.heic", [file("Music", "broken.heic"), file("Music", "c.jpg")]);

    expect(await within(viewer()).findByText("This file can't be shown here, but you can download it.")).toBeDefined();
    expect(within(viewer()).queryByRole("img")).toBeNull();

    await userEvent.click(button("Next"));
    expect(await within(viewer()).findByRole("img", { name: "c.jpg" })).toBeDefined();
  });

  it("is the text, and says when that is only its first part", async () => {
    await renderMusicAt("/files/Music?file=c.txt", [file("Music", "c.txt", 64 * 1024), file("Music", "d.txt", 64 * 1024 + 1)]);
    expect(await within(viewer()).findByText(/^First line\s+Second line$/)).toBeDefined();
    expect(within(viewer()).queryByText(/^The first/)).toBeNull();

    await userEvent.click(button("Next"));

    expect(await within(viewer()).findByText("The first 64.0 KB. Download the file for the rest.")).toBeDefined();
    expect(requests.at(-1)?.url).toContain("fileName=d.txt");
  });

  it("is its tile when there is nothing to show of its type", async () => {
    await renderMusicAt("/files/Music?file=a.zip", threeFiles);

    expect(viewer().querySelector(".file-preview .caption")?.textContent).toBe(".zip");
    expect(within(viewer()).getByText("This file can't be shown here, but you can download it.")).toBeDefined();
  });
});

describe("the look", () => {
  it.each([
    ["daylight", "#090b14"],
    ["ember", "#110907"],
  ])("is dark also in the theme %s", async (theme, background) => {
    ThemeStore.set(theme);
    await renderMusicAt("/files/Music?file=a.zip", threeFiles);

    expect(getComputedStyle(viewer()).getPropertyValue("--bg")).toBe(background);
    expect(getComputedStyle(viewer()).colorScheme).toBe("dark");
  });

  it.each([1600, 1000, 375])("fits a window %i pixels wide", async (width) => {
    await renderMusicAt("/files/Music?file=1.txt", [file("Music", `${"Long name ".repeat(15)}.txt`), ...files("Music", 60)], width);

    const { left, right, top, bottom } = viewer().getBoundingClientRect();
    expect(Math.min(left, top)).toBeGreaterThan(0);
    expect(right).toBeLessThan(width);
    expect(bottom).toBeLessThan(700);
    expect(viewer().scrollWidth).toBeLessThanOrEqual(viewer().clientWidth);
    for (const part of viewer().querySelectorAll(".file-preview, .viewer-side, .up-next")) {
      expect(part.scrollWidth).toBeLessThanOrEqual(part.clientWidth);
    }
  });

  // The page would otherwise be somewhere else in its list after closing
  it("keeps the page under it from scrolling", async () => {
    await renderMusicAt("/files/Music", files("Music", 200));

    await openFromList("1.txt");

    expect(getComputedStyle(document.documentElement).overflowY).toBe("hidden");
  });
});
