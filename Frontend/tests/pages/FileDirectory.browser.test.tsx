import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import "../../src/css/index.css";
import FileDirectory from "../../src/pages/FileDirectory";
import UploadStore from "../../src/utilities/UploadStore";
import { setUpFakeBackend } from "../common/FakeBackend";
import { answerLibrary, file, files, fileDirectory } from "../common/Library";
import { catchNotifications } from "../common/Notifications";
import { renderAt } from "../common/Rendering";
import { fileOfSize, sentFiles, setUpFakeUploads } from "../common/Uploads";

setUpFakeBackend();
setUpFakeUploads();

beforeEach(() => {
  catchNotifications();
  localStorage.clear();
});

afterEach(cleanup);

// Inside .content, whose width the page follows; here it is the window's
async function renderFileDirectoryAt(width: number): Promise<void> {
  await page.viewport(width, 700);
  answerLibrary([], { Music: [fileDirectory("Music/Live", 3), file("Music", `${"Long name ".repeat(20)}.mp3`), ...files("Music", 998)] });
  render(
    <MemoryRouter initialEntries={["/files/Music"]}>
      <main className="content">
        <Routes>
          <Route path="/files/*" element={<FileDirectory />} />
        </Routes>
      </main>
    </MemoryRouter>,
  );
  await screen.findByRole("heading", { name: "Live" });
}

function parts(): Array<HTMLElement> {
  return [...document.querySelectorAll<HTMLElement>(".list-part")];
}

function hasItems(part: HTMLElement): boolean {
  return part.querySelector(".list-item") !== null;
}

function heightOf(element: Element | null): number {
  return element?.getBoundingClientRect().height ?? 0;
}

// The places of the parts whose items are on the page
function partsWithItems(): Array<number> {
  return parts().flatMap((part, index) => (hasItems(part) ? [index] : []));
}

// What the CSS and the scrolling do to a long list
describe("a long file directory", () => {
  // Otherwise the page would jump when items take the place of their boxes
  it.each([
    [1900, "List", 1],
    [1900, "Grid", 6],
    [1200, "Grid", 4],
    [800, "Grid", 3],
    [375, "Grid", 2],
    [375, "List", 1],
  ])("gives at %i pixels the boxes of the %s the size of its items, in %i columns", async (width, layout, columns) => {
    await renderFileDirectoryAt(width);
    await page.getByRole("button", { name: layout, exact: true }).click();

    const [first, second] = parts();
    expect(hasItems(first)).toBe(true);
    const boxes = parts().find((part) => !hasItems(part));
    const item = first.querySelector(".list-item");
    expect(getComputedStyle(first).gridTemplateColumns.split(" ")).toHaveLength(columns);
    expect(heightOf(item)).toBeCloseTo(heightOf(boxes?.querySelector(".placeholder") ?? null), 1);
    expect(item?.scrollHeight).toBeLessThanOrEqual(Math.ceil(heightOf(item)));
    expect(heightOf(second)).toBeCloseTo(heightOf(first), 1);
    expect(document.documentElement.scrollWidth).toBe(document.documentElement.clientWidth);
  });

  it("has only the items near the screen on the page, wherever it is scrolled to", async () => {
    await renderFileDirectoryAt(1200);
    const { scrollHeight } = document.documentElement;
    expect(partsWithItems()).toEqual([0]);

    window.scrollTo(0, scrollHeight / 2);

    await waitFor(() => expect(hasItems(parts()[10])).toBe(true));
    await waitFor(() => expect(hasItems(parts()[0])).toBe(false));
    expect(partsWithItems().length).toBeLessThanOrEqual(2);
    expect(document.documentElement.scrollHeight).toBe(scrollHeight);
  });
});

describe("the upload form", () => {
  const picked = [fileOfSize(3, "a.mp4"), fileOfSize(3, "b.mp4")];

  beforeEach(async () => {
    await page.viewport(800, 600);
    answerLibrary([], { "Videos/2024": [] });
    renderAt("/files/Videos/2024", <Route path="/files/*" element={<FileDirectory />} />);
    await userEvent.click(await screen.findByRole("button", { name: "Upload" }));
  });

  function dropArea(): HTMLElement {
    return screen.getByLabelText(/^Drop files here/);
  }

  // The page's own button has the same name
  function uploadButton(): HTMLElement {
    return within(screen.getByRole("dialog", { name: "Upload to 2024" })).getByRole("button", { name: "Upload" });
  }

  it("sends the picked files to its file directory with its button, and closes", async () => {
    await userEvent.click(uploadButton());
    expect(screen.getByRole("dialog")).toBeDefined();

    await userEvent.upload(dropArea(), picked);
    expect(UploadStore.getSnapshot()).toEqual([]);
    await userEvent.click(uploadButton());

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(UploadStore.getSnapshot().map(({ file, path }) => [file.name, path])).toEqual([
      ["a.mp4", "Videos/2024"],
      ["b.mp4", "Videos/2024"],
    ]);
  });

  // The browser opens the picker for a click on the input, and gives it what is dropped on it
  it("has the file input under all of its area", () => {
    const { left, right, top, bottom } = dropArea().getBoundingClientRect();
    const middle = (left + right) / 2;

    for (const [x, y] of [[left + 20, top + 20], [middle, top + 46], [middle, top + 90], [right - 20, bottom - 20]]) {
      expect(document.elementFromPoint(x, y)).toBe(dropArea());
    }
  });

  it("closes when files are dropped, which are sent at once", async () => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(picked[0]);

    dropArea().dispatchEvent(new DragEvent("drop", { dataTransfer, bubbles: true, cancelable: true }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(sentFiles.map(({ name, path }) => [name, path])).toEqual([["a.mp4", "Videos/2024"]]);
  });

  // A file picker closed without a choice sends a cancel event, which goes up to the dialog
  it("stays open when the file picker is closed without a choice", async () => {
    dropArea().dispatchEvent(new Event("cancel", { bubbles: true }));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    expect(screen.getByRole("dialog")).toBeDefined();
  });
});
