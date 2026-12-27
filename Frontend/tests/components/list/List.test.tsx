// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import List from "../../../src/components/list/List";
import type IListItem from "../../../src/interface/list/IListItem";
import type ISortOption from "../../../src/interface/list/ISortOption";
import { renderAt } from "../../common/Rendering";
import { ListPage } from "../../common/TestComponents";
import { setNear, setUpFakeIntersections, startAwayFromScreen, startUntold } from "../../mocks/IntersectionMock";

setUpFakeIntersections();

beforeEach(() => localStorage.clear());

afterEach(cleanup);

// An item with the given name, whose row and card say which one they are
function item(name: string, size = 0, properties: Partial<IListItem> = {}): IListItem {
  return {
    Key: name,
    Name: name,
    Details: `Row · Size ${size}`,
    CardDetails: "Card",
    Icon: "file",
    Address: `/${name}`,
    getSortValue: (sort) => (sort === "size" ? size : name),
    ...properties,
  };
}

const sortOptions = [
  { name: "name", label: "Name", isDescendingByDefault: false },
  { name: "size", label: "Size", isDescendingByDefault: true },
];

const twoItems = [item("b", 1), item("a", 2)];

// Parts of 48, 48 and 4
const hundredItems = Array.from({ length: 100 }, (_, index) => item(`Item ${index + 1}`));

function renderList(props: { name?: string; items?: Array<IListItem>; sortOptions?: Array<ISortOption> }): void {
  renderAt("/", <Route path="/" element={<ListPage name="test" {...props} />} />);
}

function button(name: string): HTMLElement {
  return screen.getByRole("button", { name });
}

function isPressed(name: string): boolean {
  return button(name).getAttribute("aria-pressed") === "true";
}

function listedNames(): Array<string | null> {
  return screen.queryAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
}

function parts(): Array<Element> {
  return [...document.querySelectorAll(".list-part")];
}

// What each part has on the page: its items and its empty boxes
function contents(): Array<[number, number]> {
  return parts().map((part) => [part.querySelectorAll(".list-item").length, part.querySelectorAll(".placeholder").length]);
}

describe("the order", () => {
  it("is the first one, until another is picked", async () => {
    renderList({ items: twoItems, sortOptions });
    expect(listedNames()).toEqual(["a", "b"]);
    expect([isPressed("Name"), isPressed("Size")]).toEqual([true, false]);

    await userEvent.click(button("Size"));

    expect(listedNames()).toEqual(["a", "b"]);
    expect([isPressed("Name"), isPressed("Size")]).toEqual([false, true]);
  });

  it("starts in each order's own direction, which the button reverses", async () => {
    renderList({ items: twoItems, sortOptions });
    expect(isPressed("Descending")).toBe(false);

    await userEvent.click(button("Size"));
    expect(isPressed("Descending")).toBe(true);
    expect(listedNames()).toEqual(["a", "b"]);

    await userEvent.click(button("Descending"));
    expect(isPressed("Descending")).toBe(false);
    expect(listedNames()).toEqual(["b", "a"]);

    await userEvent.click(button("Name"));
    expect(isPressed("Descending")).toBe(false);
    expect(listedNames()).toEqual(["a", "b"]);
  });

  it("stays as the items come when there is none to pick", () => {
    renderList({ items: twoItems });

    expect(listedNames()).toEqual(["b", "a"]);
    expect(screen.queryByRole("group", { name: "Order" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Descending" })).toBeNull();
  });
});

describe("the filter", () => {
  it("leaves the items with the typed name, also from the end of a long list", async () => {
    renderList({ items: hundredItems, sortOptions });

    await userEvent.type(screen.getByRole("searchbox", { name: "Filter by name" }), "99");
    expect(listedNames()).toEqual(["Item 99"]);

    await userEvent.type(screen.getByRole("searchbox"), "x");
    expect(listedNames()).toEqual([]);
    expect(screen.getByText("No name here matches the filter.")).toBeDefined();
  });

  it("isn't there for a list without orders", () => {
    renderList({ items: twoItems });

    expect(screen.queryByRole("searchbox")).toBeNull();
  });
});

describe("the layout", () => {
  it("is rows or cards, and each item shows what it has for it", async () => {
    renderList({ items: [item("a", 2), item("b", 3, { CardDetails: undefined })] });
    expect(document.querySelector(".list-rows")).not.toBeNull();
    expect(screen.getByText("Row · Size 2")).toBeDefined();
    expect([isPressed("List"), isPressed("Grid")]).toEqual([true, false]);

    await userEvent.click(button("Grid"));

    expect(document.querySelector(".list-cards")).not.toBeNull();
    expect(screen.getByText("Card")).toBeDefined();
    expect(screen.queryByText("Row · Size 2")).toBeNull();
    // It has no shorter text for a card
    expect(screen.getByText("Row · Size 3")).toBeDefined();
    expect([isPressed("List"), isPressed("Grid")]).toEqual([false, true]);
  });
});

describe("a list without settings", () => {
  it("has rows in the order the items come in, and no toolbar", () => {
    renderAt("/", <Route path="/" element={<List items={twoItems} emptyText="Nothing here." />} />);

    expect(listedNames()).toEqual(["b", "a"]);
    expect(document.querySelector(".list-rows")).not.toBeNull();
    expect(screen.getAllByText(/^Row/)).toHaveLength(2);
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("what the device remembers", () => {
  it("has the same order, direction and layout again, in the lists of that name only", async () => {
    renderList({ items: twoItems, sortOptions });
    await userEvent.click(button("Size"));
    await userEvent.click(button("Descending"));
    await userEvent.click(button("Grid"));
    cleanup();

    renderList({ items: twoItems, sortOptions });
    expect([isPressed("Size"), isPressed("Descending"), isPressed("Grid")]).toEqual([true, false, true]);
    expect(listedNames()).toEqual(["b", "a"]);
    cleanup();

    renderList({ name: "another", items: twoItems, sortOptions });
    expect([isPressed("Size"), isPressed("Descending"), isPressed("Grid")]).toEqual([false, false, false]);
  });

  // Such as one from an older version of the site
  it("leaves out an order that isn't there", () => {
    localStorage.setItem("list-test-sort", "color");

    renderList({ items: twoItems, sortOptions });

    expect(isPressed("Name")).toBe(true);
    expect(listedNames()).toEqual(["a", "b"]);
  });
});

describe("an item", () => {
  it("is a link to where it leads, with an arrow", () => {
    renderList({ items: [item("Videos", 0, { Address: "/files/Videos", ClassName: "file-directory" })] });

    const link = screen.getByRole("link", { name: /^Videos/ });
    expect(link.getAttribute("href")).toBe("/files/Videos");
    expect(link.parentElement?.className).toBe("list-item file-directory");
    expect(link.querySelector(":scope > .icon")).not.toBeNull();
  });

  // Beside the link, not in it: a link in a link is no HTML
  it("has a download button in place of the arrow when there is something to download", () => {
    renderList({ items: [item("a.zip", 0, { DownloadAddress: "https://example.com/a", DetailsTitle: "Added today" }), item("b")] });

    const download = screen.getByRole("link", { name: "Download a.zip" });
    expect(download.closest(".item-content")).toBeNull();
    expect(document.querySelectorAll(".item-content > .icon")).toHaveLength(1);
    expect(download.getAttribute("href")).toBe("https://example.com/a");
    expect(download.getAttribute("download")).toBe("a.zip");
    expect(screen.getByTitle("Added today").textContent).toBe("Row · Size 0");
  });

  it("is no link without an address, and has no arrow", () => {
    renderList({ items: [item("1.2.3.4", 0, { Address: undefined })] });

    expect(listedNames()).toEqual(["1.2.3.4"]);
    expect(screen.queryByRole("link")).toBeNull();
    expect(document.querySelector(".item-content > .icon")).toBeNull();
  });

  it("has a button to remove it where the page can", async () => {
    const remove = vi.fn();
    renderAt("/", <Route path="/" element={<List items={twoItems} emptyText="Nothing here." onRemove={remove} />} />);

    await userEvent.click(button("Remove a"));

    expect(remove).toHaveBeenCalledExactlyOnceWith(twoItems[1]);
  });

  it("has its icon with a caption, or the first letter of its name", () => {
    renderList({ items: [item("a.zip", 0, { IconCaption: ".zip" }), item("music", 0, { Icon: undefined })] });

    const pictures = [...document.querySelectorAll(".thumb")];
    expect(pictures.map((picture) => picture.textContent)).toEqual([".zip", "M"]);
    expect(pictures.map((picture) => picture.querySelector("svg") !== null)).toEqual([true, false]);
  });
});

describe("an item's picture", () => {
  // It has an empty alt, as the name is beside it, so it has no role to find it by
  it("lies over its icon, and loads when it comes near the screen", () => {
    renderList({ items: [item("a.mp4", 0, { PictureAddress: "https://example.com/thumbnail" }), item("b.txt")] });

    const picture = getPicture();
    expect(picture.getAttribute("src")).toBe("https://example.com/thumbnail");
    expect(picture.getAttribute("alt")).toBe("");
    expect(picture.getAttribute("loading")).toBe("lazy");
    expect(picture.parentElement?.querySelector("svg")).not.toBeNull();
    expect(document.querySelectorAll(".thumb img")).toHaveLength(1);
  });

  it("goes when there is none, leaving the icon", () => {
    renderList({ items: [item("a.mp4", 0, { PictureAddress: "https://example.com/thumbnail" })] });

    fireEvent.error(getPicture());

    expect(getPicture().hidden).toBe(true);
  });

  function getPicture(): HTMLImageElement {
    const picture = document.querySelector(".thumb img");
    if (!(picture instanceof HTMLImageElement)) {
      throw new Error("No picture is on the page.");
    }

    return picture;
  }
});

describe("the parts", () => {
  it("have the items near the screen on the page, and boxes in place of the others", async () => {
    startAwayFromScreen();
    renderList({ items: hundredItems });
    expect(contents()).toEqual([[0, 48], [0, 48], [0, 4]]);

    await setNear(parts()[1], true);
    expect(contents()).toEqual([[0, 48], [48, 0], [0, 4]]);
    expect(screen.getByText("Item 49")).toBeDefined();

    await setNear(parts()[2], true);
    await setNear(parts()[1], false);
    expect(contents()).toEqual([[0, 48], [0, 48], [4, 0]]);
  });

  // Every page starts at its top, so the first items don't wait for the browser
  it("have the first one's items on the page before the browser says where it is", () => {
    startUntold();
    renderList({ items: hundredItems });

    expect(contents()).toEqual([[48, 0], [0, 48], [0, 4]]);
  });

  it("have every item once, in order", async () => {
    renderList({ items: hundredItems });

    await screen.findByText("Item 100");
    expect(listedNames()).toEqual(hundredItems.map((listItem) => listItem.Name));
  });

  it("aren't there until the items arrive, nor when there are none: a text says which", () => {
    renderList({});
    // A status, so a screen reader says it too
    expect(screen.getByText("Loading…").getAttribute("role")).toBe("status");
    expect(contents()).toEqual([]);
    expect(screen.queryByText("Nothing here.")).toBeNull();
    cleanup();

    renderList({ items: [] });
    expect(screen.queryByText("Loading…")).toBeNull();
    expect(contents()).toEqual([]);
    expect(screen.getByText("Nothing here.")).toBeDefined();
  });
});
