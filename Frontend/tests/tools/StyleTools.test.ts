import { describe, expect, it } from "vitest";
import StyleTools from "../../src/tools/StyleTools";

describe("joinClasses", () => {
  it("leaves out the classes that are off", () => {
    expect(StyleTools.joinClasses("button", false, undefined, "wide")).toBe("button wide");
  });
});

describe("getNameGradient", () => {
  it("gives a name the same colors every time, and another name others", () => {
    expect(StyleTools.getNameGradient("Videos")).toBe(StyleTools.getNameGradient("Videos"));
    expect(StyleTools.getNameGradient("Videos")).not.toBe(StyleTools.getNameGradient("Music"));
    expect(StyleTools.getNameGradient("Videók")).toMatch(/^linear-gradient\(135deg, hsl\(\d+ 70% 58%\), hsl\(\d+ 75% 48%\)\)$/);
  });
});
