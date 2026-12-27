import { expect, it } from "vitest";
import FileData from "../../src/models/FileData";
import FilterTools from "../../src/tools/FilterTools";
import { file } from "../common/Library";

const files = ["Árvíztűrő.2026.S01E02.mkv", "arvizturo 2025.mp4", "Beach.jpg"].map((name) => new FileData(file("Videos", name)));

it.each([
  { text: "", names: ["Árvíztűrő.2026.S01E02.mkv", "arvizturo 2025.mp4", "Beach.jpg"] },
  { text: "BEA", names: ["Beach.jpg"] },
  { text: "arviz", names: ["Árvíztűrő.2026.S01E02.mkv", "arvizturo 2025.mp4"] },
  { text: "ÁRVÍZ", names: ["Árvíztűrő.2026.S01E02.mkv", "arvizturo 2025.mp4"] },
  { text: " s01  arviz ", names: ["Árvíztűrő.2026.S01E02.mkv"] },
  { text: "beach 2026", names: [] },
])("finds the names with every word of '$text'", ({ text, names }) => {
  expect(FilterTools.filterByName(files, text).map((item) => item.Name)).toEqual(names);
});
