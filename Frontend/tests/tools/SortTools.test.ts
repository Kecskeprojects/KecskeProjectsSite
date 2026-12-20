import { describe, expect, it } from "vitest";
import SortEnum from "../../src/enum/SortEnum";
import FileData from "../../src/models/FileData";
import FileDirectoryData from "../../src/models/FileDirectoryData";
import SortTools from "../../src/tools/SortTools";
import FileSortOptions from "../../src/utilities/FileSortOptions";
import { file, fileDirectory } from "../common/Library";

describe("sortByName", () => {
  // Hungarian would sort "cs" after "cz", and "Part 10" would come before "Part 2" by its letters
  it("sorts in English, and by the numbers in the names", () => {
    const names = ["Part 10", "czech", "Part 2", "csak", "Álom", "Beach"];

    const sorted = SortTools.sortByName(names.map((name) => ({ Name: name })));

    expect(sorted.map((item) => item.Name)).toEqual(["Álom", "Beach", "csak", "czech", "Part 2", "Part 10"]);
  });
});

describe("sortItems", () => {
  const items = [
    new FileData(file("Videos", "b.mp4", 10, "2026-12-01T10:00:00Z")),
    new FileDirectoryData(fileDirectory("Videos/Old name", 3, "2026-12-05T10:00:00Z")),
    new FileData(file("Videos", "c.mp4", 300, "2026-12-06T10:00:00Z")),
    new FileData(file("Videos", "a.mp4", 10, "2026-12-01T10:00:00Z")),
    new FileDirectoryData(fileDirectory("Videos/Album 1", 5, "2026-12-01T10:00:00Z")),
  ];

  // The size of a file directory isn't known, so they are all alike in it
  it.each([
    [SortEnum.Newest, ["Old name", "Album 1", "c.mp4", "a.mp4", "b.mp4"]],
    [SortEnum.Name, ["Album 1", "Old name", "a.mp4", "b.mp4", "c.mp4"]],
    [SortEnum.Size, ["Album 1", "Old name", "c.mp4", "a.mp4", "b.mp4"]],
  ])("puts the file directories before the files, each by %s, and by name those that are alike", (name, names) => {
    const option = FileSortOptions.find((sortOption) => sortOption.name === name);
    if (!option) {
      throw new Error(`There is no order by ${name}`);
    }

    expect(SortTools.sortItems(items, option).map((item) => item.Name)).toEqual(names);
    // The list it was given stays as it was
    expect(items[0].Name).toBe("b.mp4");
  });
});
