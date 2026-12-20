import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import "../../src/css/index.css";
import FileDirectory from "../../src/pages/FileDirectory";
import { setUpFakeBackend } from "../common/FakeBackend";
import { answerLibrary, file, files, fileDirectory } from "../common/Library";
import { catchNotifications } from "../common/Notifications";

// What the CSS and the scrolling do to a long list
setUpFakeBackend();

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
