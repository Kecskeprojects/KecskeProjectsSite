import { describe, expect, it } from "vitest";
import SortOptions from "../../src/enum/list/SortOptions";
import FileData from "../../src/models/FileData";
import FileDirectoryData from "../../src/models/FileDirectoryData";
import SortTools from "../../src/tools/SortTools";
import { file, fileDirectory } from "../common/Library";

describe("sortByName", () => {
  // Hungarian would sort "cs" after "cz", and "Part 10" would come before "Part 2" by its letters
  it("sorts in English, and by the numbers in the names", () => {
    const names = ["Part 10", "czech", "Part 2", "csak", "Álom", "Beach"];

    const sorted = SortTools.sortByName(names.map((name) => ({ Name: name })));

    expect(sorted.map((item) => item.Name)).toEqual(["Álom", "Beach", "csak", "czech", "Part 2", "Part 10"]);
  });
});

describe("sortByValue", () => {
  const items = [
    { Name: "none" },
    { Name: "b", value: 1 },
    { Name: "high", value: 2 },
    { Name: "a", value: 1 },
  ];

  it.each([
    { isDescending: true, names: ["high", "a", "b", "none"] },
    { isDescending: false, names: ["a", "b", "high", "none"] },
  ])("puts what has no value last (descending: $isDescending), and those alike by name", ({ isDescending, names }) => {
    const sorted = SortTools.sortByValue(items, (item) => item.value, isDescending);

    expect(sorted.map((item) => item.Name)).toEqual(names);
  });
});

describe("sortItems", () => {
  const files = [
    new FileData(file("Videos", "b.mp4", 10, "2026-12-01T10:00:00Z")),
    new FileData(file("Videos", "c.mp4", 300, "2026-12-06T10:00:00Z")),
    new FileData(file("Videos", "a.mp4", 10, "2026-12-01T10:00:00Z")),
  ];

  it.each([
    { option: SortOptions.CreatedOn, names: ["c.mp4", "a.mp4", "b.mp4"] },
    { option: SortOptions.Name, names: ["a.mp4", "b.mp4", "c.mp4"] },
    { option: SortOptions.Size, names: ["c.mp4", "a.mp4", "b.mp4"] },
  ])("sorts files by $option.name in its own direction, and those alike by name", ({ option, names }) => {
    const sorted = SortTools.sortItems(files, option.name, option.isDescendingByDefault);

    expect(sorted.map((item) => item.Name)).toEqual(names);
    // The list it was given stays as it was
    expect(files[0].Name).toBe("b.mp4");
  });

  it.each([
    { option: SortOptions.Name, names: ["c.mp4", "b.mp4", "a.mp4"] },
    { option: SortOptions.Size, names: ["a.mp4", "b.mp4", "c.mp4"] },
  ])("turns the order by $option.name around", ({ option, names }) => {
    const sorted = SortTools.sortItems(files, option.name, !option.isDescendingByDefault);

    expect(sorted.map((item) => item.Name)).toEqual(names);
  });

  // The size of a file directory isn't known, so they are all alike in it
  it.each([
    { option: SortOptions.CreatedOn, names: ["Old name", "Album 1"] },
    { option: SortOptions.Name, names: ["Album 1", "Old name"] },
    { option: SortOptions.Size, names: ["Album 1", "Old name"] },
  ])("sorts file directories by $option.name", ({ option, names }) => {
    const fileDirectories = [
      new FileDirectoryData(fileDirectory("Videos/Old name", 3, "2026-12-05T10:00:00Z")),
      new FileDirectoryData(fileDirectory("Videos/Album 1", 5, "2026-12-01T10:00:00Z")),
    ];

    const sorted = SortTools.sortItems(fileDirectories, option.name, option.isDescendingByDefault);

    expect(sorted.map((item) => item.Name)).toEqual(names);
  });
});
