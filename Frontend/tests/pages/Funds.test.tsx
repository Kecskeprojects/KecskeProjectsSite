// @vitest-environment jsdom
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Route } from "react-router-dom";
import Funds from "../../src/pages/Funds";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { loggedInUser, renderAt } from "../common/Rendering";
import { answerEveryRequestWith, sentRequests } from "../mocks/AxiosMock";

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
    type: "Részvény",
    currency: "EUR",
    startDate: "2010-05-06",
    lastPriceDate: "2026-12-21",
    riskLevel: 4,
    holdingTime: "Hosszú távra (min. 5 év)",
    figures: [{ ...figures, years: 1, yearlyYield: 0.5 }, figures],
  },
  {
    fundCode: "HU02",
    name: "Young Fund",
    type: "Új",
    currency: "HUF",
    startDate: "2025-05-06",
    lastPriceDate: "2026-12-22",
    riskLevel: 2,
    holdingTime: "Bármeddig",
    figures: [{ ...figures, years: 1 }],
  },
];

setUpFakeBackend();

afterEach(cleanup);

it("compares the funds over 3 years, with a dash for what a younger one has no figures for", async () => {
  answerEveryRequestWith(200, { content: funds });
  renderAt("/funds", <Route path="/funds" element={<Funds />} />, loggedInUser("Admin"));

  const rows = (await screen.findAllByRole("row")).slice(1);
  const texts = rows.map((row) => within(row).getAllByRole("cell").map((cell) => cell.textContent));
  expect(texts).toEqual([
    ["2010", "8.1%", "4.5%", "12.0%", "-15.2%", "0.46", "30.0%", "-2.0%"],
    ["2025", "–", "–", "–", "–", "–", "–", "–"],
  ]);
  expect(within(rows[0]).getByText("Shares · EUR · risk 4/7 · at least 5 years")).toBeDefined();
  expect(within(rows[1]).getByText("Új · HUF · risk 2/7 · Bármeddig")).toBeDefined();
  expect(screen.getByText(/^2 funds of OTP over the last 3 years, in HUF, until 22 Dec 2026\./)).toBeDefined();
  expect(sentRequests()).toEqual([["get", `${backendUrl}/Fund/GetFunds`]]);
});
