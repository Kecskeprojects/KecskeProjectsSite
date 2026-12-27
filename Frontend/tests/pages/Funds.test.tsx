// @vitest-environment jsdom
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it } from "vitest";
import { Route } from "react-router-dom";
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

// Made up. The second one is younger than the 3 years, and of a type and a holding time that are new
const funds = [
  {
    fundCode: "HU01",
    name: "Old Fund",
    series: "B",
    type: "Részvény",
    currency: "EUR",
    startDate: "2010-05-06",
    lastPriceDate: "2026-12-21",
    riskLevel: 4,
    holdingTime: "Hosszú távra (min. 5 év)",
    figures: [{ ...figures, years: 1, yearlyYield: 0.5 }, figures],
    similarities: { "1": { HU01: 1, HU02: -0.254 }, "3": { HU01: 1 } },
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
    similarities: { "1": { HU01: -0.254, HU02: 1 }, "3": {} },
    relativePrices: [1, 0.75],
  },
];

setUpFakeBackend();
setUpFakeScrolling();

beforeEach(() => renderPage(funds));

afterEach(cleanup);

async function renderPage(content: Array<unknown>): Promise<void> {
  answerEveryRequestWith(200, { content });
  renderAt("/funds", <Route path="/funds" element={<Funds />} />, loggedInUser("Admin"));
  await screen.findByRole("table");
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
  expect(sentRequests()).toEqual([["get", `${backendUrl}/Fund/GetFundComparison`]]);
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
  expect(screen.getByText(/inflation, 3\.4% a year\. Younger than 3 years and not shown: 1\.$/)).toBeDefined();

  await click("1 year");
  expect(dots()).toEqual([
    ["Old Fund50.0% a year · volatility 12.0%", expect.closeTo(34.29), 100, true],
    ["Young Fund8.1% a year · volatility 12.0%", expect.closeTo(34.29), expect.closeTo(46.2), false],
  ]);

  expect(screen.getByText(/ a year\. Hollow dot: further out than the chart goes\.$/)).toBeDefined();

  await userEvent.type(screen.getByRole("searchbox"), "young");
  expect(dots()).toHaveLength(1);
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

it("picks a fund in the chart too, where the others are fainter the more similarly they move", async () => {
  const opacities = (): Array<string> =>
    [...document.querySelectorAll<HTMLElement>(".fund-dot .dot")].map((dot) => dot.style.opacity);
  await click("1 year");
  await click("Since");

  await click("Old Fund in the chart");
  expect(names()).toEqual(["Old Fund", "Young Fund"]);
  expect(screen.getByRole("columnheader", { name: /^Similarity/ }).ariaSort).toBe("descending");
  expect(scrolledToElements).toEqual([]);
  expect(dots()[1][0]).toBe("Young Fund8.1% a year · volatility 12.0% · similarity -0.25");
  expect(opacities()).toEqual(["1", "1"]);

  await userEvent.type(screen.getByRole("searchbox"), "young");
  expect(dots()).toHaveLength(2);

  await click("Old Fund in the chart");
  expect(dots()).toHaveLength(1);
  expect(names()).toEqual(["Young Fund"]);
});

it("compares up to three funds, where another one takes the place of the last", async () => {
  cleanup();
  const oldFund = { ...funds[0], similarities: {} };
  await renderPage(["A", "B", "C", "D"].map((letter) => ({ ...oldFund, fundCode: letter, name: `${letter} Fund` })));

  await click("D Fund");
  await click("B Fund");
  await click("C Fund in the chart");
  expect(names()).toEqual(["D Fund", "B Fund", "C Fund", "A Fund"]);

  await click("A Fund");
  expect(names()).toEqual(["D Fund", "B Fund", "A Fund", "C Fund"]);

  await click("D Fund");
  expect(names()).toEqual(["B Fund", "A Fund", "C Fund", "D Fund"]);
  expect(rows()[0].querySelector(".picked-1")).not.toBeNull();
  expect(document.querySelectorAll(".fund-dot .picked-1, .fund-dot .picked-2, .fund-dot .picked-3")).toHaveLength(2);
});

// The 3 years have 783 weekdays, and the last of them is the last one of both funds
it("shows how far the picked funds were below their highest price, as lines that end on the same day", async () => {
  const lines = (): Array<string | null> =>
    [...document.querySelectorAll(".fund-chart polyline")].map((line) => line.getAttribute("points"));
  await click("Falls over time");
  expect(lines()).toEqual([]);

  await click("Old Fund");
  await click("Young Fund");
  expect(lines()).toEqual(["781,0 782,25", "778,0 779,0 780,50 781,25 782,0"]);
  expect(screen.getAllByText(/^-?\d+%$/).map((line) => line.textContent)).toEqual([
    "0%",
    "-10%",
    "-20%",
    "-30%",
    "-40%",
    "-50%",
  ]);
  expect(screen.getAllByText(/^\w+ 20\d\d$/).map((date) => date.textContent)).toEqual([
    "Dec 2023",
    "Sept 2024",
    "Jun 2025",
    "Mar 2026",
    "Dec 2026",
  ]);
});
