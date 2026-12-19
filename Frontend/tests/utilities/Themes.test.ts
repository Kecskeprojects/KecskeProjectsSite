import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import Themes from "../../src/utilities/Themes";

// Read from disk, because Vitest replaces an imported CSS file with an empty string
const css = readFileSync(new URL("../../src/css/variables.css", import.meta.url), "utf8");

const colors = ["--accent", "--accent-2", "--bg", "--bg-2", "--muted", "--on-accent", "--panel", "--text"];

// The [data-theme="..."] blocks: the theme's key, and the names of the properties it sets
const blocks = new Map(
  [...css.matchAll(/\[data-theme="([^"]+)"\] \{([^}]*)\}/g)].map(([, key, body]) => [
    key,
    [...body.matchAll(/(--[\w-]+):/g)].map(([, property]) => property).sort(),
  ]),
);

describe("Themes", () => {
  it.each(Themes.All.map((theme) => theme.key))("%s has its block with all eight colors, and nothing else", (key) => {
    expect(blocks.get(key)).toEqual(colors);
  });

  it("lists every theme that has a block", () => {
    expect([...blocks.keys()].sort()).toEqual(Themes.All.map((theme) => theme.key).sort());
  });

  // The pickers show them in this order, under Dark and Light
  it("lists the dark themes before the light ones", () => {
    const lightness = Themes.All.map((theme) => theme.isLight);

    expect(lightness).toEqual([...lightness].sort());
  });

  it("finds a theme by its key", () => {
    expect(Themes.get("paper").label).toBe("Paper");
  });

  it.each([null, "", "sepia"])("gives the default theme for %j, which is no theme", (key) => {
    expect(Themes.get(key)).toBe(Themes.Default);
  });
});
