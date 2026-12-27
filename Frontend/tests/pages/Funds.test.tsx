// @vitest-environment jsdom
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it } from "vitest";
import { Route } from "react-router-dom";
import Constants from "../../src/enum/Constants";
import Funds from "../../src/pages/Funds";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { loggedInUser, renderAt } from "../common/Rendering";
import { answerEveryRequestWith, sentRequests } from "../mocks/AxiosMock";
import { scrolledToElements, setUpFakeScrolling } from "../mocks/ScrollMock";

const figures = {
  years: 3,
  yearlyYield: 0.081,
  yearlyYieldAfterInflation: 0.045,
  volatility: 0.12,
  largestFall: -0.152,
  yieldForRisk: 0.456,
  losingPeriodShare: 0.3,
  worstPeriodYearlyYield: -0.02,
};

// Made up. The first one stands for the money market fund. The second one is younger than the 3 years, and of a type and a holding time that are new
const funds = [
  {
    fundCode: Constants.MoneyMarketFundCode,
    name: "Old Fund",
    series: "B",
    type: "Részvény",
    currency: "EUR",
    startDate: "2010-05-06",
    lastPriceDate: "2026-12-21",
    riskLevel: 4,
    holdingTime: "Hosszú távra (min. 5 év)",
    figures: [{ ...figures, years: 1, yearlyYield: 0.5 }, figures],
    similarities: {
      "1": { [Constants.MoneyMarketFundCode]: 1, HU02: -0.254 },
      "3": { [Constants.MoneyMarketFundCode]: 1 },
    },
    relativePrices: [1, 2, 1, 1.5, 3],
  },
  {
    fundCode: "HU02",
    name: "Young Fund",
    series: "",
    type: "Új",
    currency: "HUF",
    startDate: "2025-05-06",
    lastPriceDate: "2026-12-22",
    riskLevel: 2,
    holdingTime: "Bármeddig",
    figures: [{ ...figures, years: 1, losingPeriodShare: null, worstPeriodYearlyYield: null }],
    similarities: { "1": { [Constants.MoneyMarketFundCode]: -0.254, HU02: 1 }, "3": {} },
    relativePrices: [1, 0.75],
  },
];

setUpFakeBackend();
setUpFakeScrolling();

beforeEach(() => renderPage(funds));

afterEach(cleanup);

// Without other price levels, there was no inflation until the last day
async function renderPage(content: Array<unknown>, relativePriceLevels = [1, 1, 1.5]): Promise<void> {
  answerEveryRequestWith(200, { content: { funds: content, relativePriceLevels } });
  renderAt("/funds", <Route path="/funds" element={<Funds />} />, loggedInUser("Admin"));
  await screen.findByRole("table");
}

function lines(): Array<string | null> {
  return [...document.querySelectorAll("polyline")].map((line) => line.getAttribute("points"));
}

// What stands below the chart
function notes(): Array<string | null> {
  return screen.getAllByRole("listitem").map((item) => item.textContent);
}

// The similarities are those of 3 years
function createFund(letter: string, similarities: Record<string, number>): object {
  return { ...funds[0], fundCode: letter, name: `${letter} Fund`, similarities: { "3": similarities } };
}

function rows(): Array<HTMLElement> {
  return screen.getAllByRole("row").slice(1);
}

function names(): Array<string | undefined> {
  return rows().map((row) => /^\w+ Fund/.exec(within(row).getByRole("rowheader").textContent)?.[0]);
}

// What each dot's label says, where the dot is, and whether it is hollow
function dots(): Array<[string, number, number, boolean]> {
  return [...document.querySelectorAll<HTMLElement>(".fund-dot")].map((dot) => [
    dot.textContent,
    parseFloat(dot.style.left),
    parseFloat(dot.style.bottom),
    dot.querySelector(".hollow") !== null,
  ]);
}

function closeTo(numbers: Array<number>): Array<unknown> {
  return numbers.map((number): unknown => expect.closeTo(number));
}

// Where the elements are, in percent of the chart
function places(selector: string, side: "left" | "top" | "bottom"): Array<number> {
  return [...document.querySelectorAll<HTMLElement>(selector)].map((element) => parseFloat(element.style[side]));
}

function pickedClasses(selector: string): Array<string | undefined> {
  return [...document.querySelectorAll(selector)].map(
    (element) => /picked-\d/.exec(element.getAttribute("class") ?? "")?.[0],
  );
}

async function click(label: string): Promise<void> {
  await userEvent.click(screen.getByRole("button", { name: label }));
}

it("compares the funds over 3 years, with a dash for what a younger one has no figures for", () => {
  const texts = rows().map((row) =>
    within(row)
      .getAllByRole("cell")
      .map((cell) => cell.textContent),
  );
  expect(texts).toEqual([
    ["2010", "8.1%", "4.5%", "12.0%", "-15.2%", "0.46", "30.0%", "-2.0%"],
    ["2025", "–", "–", "–", "–", "–", "–", "–"],
  ]);
  expect(within(rows()[0]).getByText("Shares · EUR · series B · risk 4/7 · at least 5 years")).toBeDefined();
  expect(within(rows()[1]).getByText("Új · HUF · risk 2/7 · Bármeddig")).toBeDefined();
  expect(screen.getByText(/^2 funds of OTP, in HUF, with prices up to 22 Dec 2026\./)).toBeDefined();
  expect(sentRequests()).toEqual([["get", `${backendUrl}/Fund/CompareFunds`]]);
});

it("shows the figures of the chosen years", async () => {
  await click("1 year");

  expect(rows().map((row) => within(row).getAllByRole("cell")[1].textContent)).toEqual(["50.0%", "8.1%"]);
  expect(rows().map((row) => within(row).getAllByRole("cell")[7].textContent)).toEqual(["-2.0%", "–"]);
  expect(screen.getByRole("button", { name: "1 year", pressed: true })).toBeDefined();
});

it("draws a dot for each fund that is old enough, and one beyond the axes at their end", async () => {
  expect(dots()).toEqual([
    ["Old Fund8.1% a year · volatility 12.0%", expect.closeTo(34.29), expect.closeTo(46.2), false],
  ]);
  expect(screen.getByText(/still made less\. Younger than 3 years and not shown: 1\.$/)).toBeDefined();

  await click("1 year");
  expect(dots()).toEqual([
    ["Old Fund50.0% a year · volatility 12.0%", expect.closeTo(34.29), 100, true],
    ["Young Fund8.1% a year · volatility 12.0%", expect.closeTo(34.29), expect.closeTo(46.2), false],
  ]);

  expect(screen.getByText(/still made less\. Hollow dot: further out than the chart goes\.$/)).toBeDefined();

  await userEvent.type(screen.getByRole("searchbox"), "young");
  expect(dots()).toHaveLength(1);
});

// The yields go from -15% to 35%, and the volatility from 0% to 35%
it("draws the numbers beside the axes and the two lines where a dot with that value is, whatever is shown", async () => {
  await userEvent.type(screen.getByRole("searchbox"), "young");
  expect(places(".chart-line", "bottom")).toEqual(closeTo([10, 30, 50, 70, 90, 36.89, 46.2]));
  expect(places(".chart-mark", "left")).toEqual(closeTo([0, 28.57, 57.14, 85.71]));
  expect([...document.querySelectorAll(".chart-line, .chart-mark")].map((mark) => mark.textContent)).toEqual([
    "-10%",
    "0%",
    "10%",
    "20%",
    "30%",
    "0%",
    "10%",
    "20%",
    "30%",
    "Inflation 3.4%",
    "Money market fund 8.1%",
  ]);
  // The upper line has its name above it
  expect([...document.querySelectorAll(".line-name")].map((name) => name.className)).toEqual([
    "line-name",
    "line-name above",
  ]);
});

it("sorts by a column with the highest first, or by name from A, and the other way at the second click", async () => {
  expect(names()).toEqual(["Old Fund", "Young Fund"]);

  await click("Since");
  expect(names()).toEqual(["Young Fund", "Old Fund"]);
  expect(screen.getByRole("columnheader", { name: /^Since/ }).ariaSort).toBe("descending");
  await click("Since");
  expect(names()).toEqual(["Old Fund", "Young Fund"]);

  await click("Fund");
  expect(names()).toEqual(["Old Fund", "Young Fund"]);
  await click("Fund");
  expect(names()).toEqual(["Young Fund", "Old Fund"]);
});

it("filters by name, and keeps the order while nothing matches", async () => {
  await click("Since");
  const filter = screen.getByRole("searchbox", { name: "Filter by name" });

  await userEvent.type(filter, "old");
  expect(names()).toEqual(["Old Fund"]);

  await userEvent.type(filter, "x");
  expect(names()).toEqual([]);
  expect(screen.getByText("No name here matches the filter.")).toBeDefined();

  await userEvent.clear(filter);
  expect(names()).toEqual(["Young Fund", "Old Fund"]);
});

it("puts a picked fund at the top, with how similarly the others move, until a second click", async () => {
  const similarities = (): Array<string> => rows().map((row) => within(row).getAllByRole("cell")[0].textContent);

  await click("1 year");
  await click("Young Fund");
  expect(names()).toEqual(["Young Fund", "Old Fund"]);
  expect(screen.getByRole("columnheader", { name: /^Similarity/ }).ariaSort).toBe("descending");
  expect(similarities()).toEqual(["1.00", "-0.25"]);
  expect(scrolledToElements).toHaveLength(1);

  await userEvent.type(screen.getByRole("searchbox"), "old");
  expect(names()).toEqual(["Young Fund", "Old Fund"]);

  await click("3 years");
  expect(similarities()).toEqual(["–", "–"]);
  expect(screen.getByText("Young Fund is younger than 3 years, so there is nothing to compare.")).toBeDefined();

  await click("Young Fund");
  expect(names()).toEqual(["Old Fund"]);
  expect(screen.queryByRole("columnheader", { name: /^Similarity/ })).toBeNull();
});

it("picks a fund in the chart too", async () => {
  await click("1 year");
  await click("Since");

  await click("Old Fund in the chart");
  expect(names()).toEqual(["Old Fund", "Young Fund"]);
  expect(screen.getByRole("columnheader", { name: /^Similarity/ }).ariaSort).toBe("descending");
  expect(scrolledToElements).toEqual([]);
  expect(dots()[1][0]).toBe("Young Fund8.1% a year · volatility 12.0% · similarity -0.25");

  await userEvent.type(screen.getByRole("searchbox"), "young");
  expect(dots()).toHaveLength(2);

  await click("Old Fund in the chart");
  expect(dots()).toHaveLength(1);
  expect(names()).toEqual(["Young Fund"]);
});

it("compares up to three funds, where another one takes the place of the last", async () => {
  cleanup();
  await renderPage(["A", "B", "C", "D"].map((letter) => createFund(letter, {})));

  await click("D Fund");
  await click("B Fund");
  await click("C Fund in the chart");
  expect(names()).toEqual(["D Fund", "B Fund", "C Fund", "A Fund"]);

  await click("A Fund");
  expect(names()).toEqual(["D Fund", "B Fund", "A Fund", "C Fund"]);

  await click("D Fund");
  expect(names()).toEqual(["B Fund", "A Fund", "C Fund", "D Fund"]);
  expect(pickedClasses(".fund-dot .dot")).toEqual(["picked-2", "picked-1", undefined, undefined]);
  expect(pickedClasses("tbody .fund-key")).toEqual(["picked-1", "picked-2"]);
  expect(pickedClasses("figure .fund-key")).toEqual(["picked-1", "picked-2"]);
  expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["B Fund", "A Fund"]);
});

it("compares the others with the first picked fund, and draws them fainter the more similarly they move", async () => {
  cleanup();
  await renderPage([
    createFund("A", { A: 1, B: 0.5, C: 1, D: -0.5 }),
    createFund("B", { A: 0.5, B: 1, C: 0, D: 0 }),
    createFund("C", { A: 1, B: 0, C: 1, D: 0 }),
    createFund("D", { A: -0.5, B: 0, C: 0, D: 1 }),
  ]);

  await click("A Fund");
  await click("D Fund");
  expect(rows().map((row) => within(row).getAllByRole("cell")[0].textContent)).toEqual([
    "1.00",
    "-0.50",
    "1.00",
    "0.50",
  ]);
  expect(
    [...document.querySelectorAll<HTMLElement>(".fund-dot .dot")].map((dot) => parseFloat(dot.style.opacity)),
  ).toEqual([1, expect.closeTo(0.6), expect.closeTo(0.2), 1]);

  await click("D Fund");
  expect(document.querySelectorAll<HTMLElement>(".fund-dot .dot")[3].style.opacity).toBe("1");
});

// The price before the year began was ten times as high
it("counts the growth from the first day of the chosen years", async () => {
  cleanup();
  await renderPage([{ ...funds[0], relativePrices: [10, ...Array<number>(260).fill(1), 0.5] }], [1]);

  await click("1 year");
  await click("Growth over time");
  await click("Old Fund");
  expect(document.querySelector(".picked-1[points]")?.getAttribute("points")).toMatch(/^0,0 1,0 .* 259,0 260,50$/);
});

// The 3 years have 783 weekdays, and the last of them is the last one of both funds
it("shows how much the prices of the picked funds have changed, but for those younger than the years", async () => {
  cleanup();
  await renderPage([
    funds[0],
    { ...createFund("Halved", {}), relativePrices: [2, 1.5, 1] },
    { ...createFund("Young", {}), figures: [] },
  ]);
  await click("Growth over time");
  // The inflation alone, from +50% down to 0%
  expect(lines()).toEqual(["780,50 781,50 782,0"]);
  expect(
    screen.getByText("Click up to three names in the table to see how their prices have changed since Dec 2023."),
  ).toBeDefined();

  await click("Young Fund");
  await click("Old Fund");
  await click("Halved Fund");
  // From +200% at the top down to -50%. The one picked first is drawn last, so it lies above the other
  expect(lines()).toEqual([
    "780,200 781,200 782,150",
    "780,200 781,225 782,250",
    "778,200 779,100 780,200 781,150 782,0",
  ]);
  expect(pickedClasses("polyline")).toEqual([undefined, "picked-3", "picked-2"]);
  expect(document.querySelector(".fund-chart svg")?.getAttribute("viewBox")).toBe("0 0 783 250");
  expect(places(".chart-line", "top")).toEqual(closeTo([0, 20, 40, 60, 80, 100]));
  expect([...document.querySelectorAll(".chart-line")].map((line) => line.textContent)).toEqual([
    "+200%",
    "+150%",
    "+100%",
    "+50%",
    "0%",
    "-50%",
  ]);
  expect(screen.getByText(/since Dec 2023, in HUF: /)).toBeDefined();
  expect(notes()).toEqual(["Young Fund: younger than 3 years, not shown", "Old Fund", "Halved Fund", "Inflation"]);
  expect(places(".chart-mark", "left")).toEqual([0, 25, 50, 75, 100]);
  expect([...document.querySelectorAll(".chart-mark")].map((date) => date.textContent)).toEqual([
    "Dec 2023",
    "Sept 2024",
    "Jun 2025",
    "Mar 2026",
    "Dec 2026",
  ]);
});

// The deepest loss is the backend's figure, and the longest one is counted here
it("shows what somebody would have lost who bought at the worst time, and for how long", async () => {
  cleanup();
  const recovered = [2, ...Array<number>(65).fill(1), 2, 1.5, 2];
  await renderPage([
    { ...createFund("Recovered", {}), relativePrices: recovered },
    { ...createFund("Falling", {}), relativePrices: [1, 4, ...Array<number>(260).fill(3)] },
    { ...createFund("Young", {}), figures: [] },
  ]);
  await click("Bought at the worst time");
  expect(lines()).toEqual([]);
  expect(screen.getByText(/^Click up to three names .* at the worst moment since Dec 2023\.$/)).toBeDefined();

  await click("Recovered Fund");
  await click("Falling Fund");
  await click("Young Fund");
  expect(notes()).toEqual([
    "Recovered Fund: -15.2%, 3 months",
    "Falling Fund: -15.2%, 12 months so far",
    "Young Fund: younger than 3 years, not shown",
  ]);
  // From 0% at the top down to -50%, without the inflation
  expect(pickedClasses("polyline")).toEqual(["picked-2", "picked-1"]);
  expect(lines()[0]).toMatch(/^521,0 522,0 523,25 524,25 .* 782,25$/);
  expect(lines()[1]).toMatch(/^714,0 715,50 .* 779,50 780,0 781,25 782,0$/);
  expect([...document.querySelectorAll(".chart-line")].map((line) => line.textContent)).toEqual([
    "0%",
    "-10%",
    "-20%",
    "-30%",
    "-40%",
    "-50%",
  ]);
  expect(places(".chart-line", "top")).toEqual(closeTo([0, 20, 40, 60, 80, 100]));
});
