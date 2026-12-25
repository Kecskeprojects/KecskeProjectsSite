// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { Route } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type IFileDirectoryJson from "../../src/interface/json/IFileDirectoryJson";
import CategoryContextModel from "../../src/models/CategoryContextModel";
import FileDirectoryData from "../../src/models/FileDirectoryData";
import Categories from "../../src/pages/Categories";
import { CategoryContext } from "../../src/utilities/Contexts";
import { category } from "../common/Library";
import { renderAt } from "../common/Rendering";
import { setUpFakeIntersections } from "../mocks/IntersectionMock";

setUpFakeIntersections();

beforeEach(() => localStorage.clear());

afterEach(cleanup);

// No categories are ones that haven't arrived yet
function renderCategories(categories?: Array<IFileDirectoryJson>): void {
  const page = (
    <CategoryContext.Provider value={new CategoryContextModel(categories?.map((item) => new FileDirectoryData(item)))}>
      <Categories />
    </CategoryContext.Provider>
  );
  renderAt("/files", <Route path="/files" element={page} />);
}

describe("Categories", () => {
  it("links to the categories, each with its number of items", () => {
    renderCategories([category("Family videos", 4, ["Family", "Friends"]), category("Music", 1284)]);

    expect(screen.getByRole("heading", { level: 1, name: "Categories" })).toBeDefined();
    expect(screen.getByRole("link", { name: /Family videos/ }).getAttribute("href")).toBe("/files/Family%20videos");
    const names = screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
    expect(names).toEqual(["Family videos", "Music"]);
    expect(screen.getByText("1,284 items")).toBeDefined();
  });

  // The categories always come by name
  it("has no orders, no way to another file directory and nothing to upload", () => {
    renderCategories([category("Music")]);

    expect(screen.queryByRole("group", { name: "Order" })).toBeNull();
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.queryByRole("button", { name: "Upload" })).toBeNull();
  });

  it("says when nothing is shared, but not before it is known", () => {
    renderCategories();
    expect(screen.queryByText("Nothing is shared with you yet.")).toBeNull();
    cleanup();

    renderCategories([]);
    expect(screen.getByText("Nothing is shared with you yet.")).toBeDefined();
  });
});
