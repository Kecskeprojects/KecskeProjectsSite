// @vitest-environment jsdom
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Route } from "react-router-dom";
import Blocklist from "../../src/pages/Blocklist";
import LogTools from "../../src/tools/LogTools";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { catchNotifications } from "../common/Notifications";
import { loggedInUser, renderAt } from "../common/Rendering";
import { answer, requests } from "../mocks/AxiosMock";
import { setUpFakeIntersections } from "../mocks/IntersectionMock";

const getBlocklist = `${backendUrl}/Security/GetBlocklist`;

// The first one was blocked by hand
const addresses = [
  { ipAddress: "9.9.9.9", userName: "kecske", rejectedAccountId: null, rejectedUserName: null, createdOnUtc: "2026-01-02T12:00:00Z" },
  { ipAddress: "1.1.1.1", userName: "anna", rejectedAccountId: 7, rejectedUserName: "spam-bot", createdOnUtc: "2026-01-01T12:00:00Z" },
];

setUpFakeBackend();
setUpFakeIntersections();

beforeEach(() => {
  catchNotifications();
  answer((config) => ({
    status: 200,
    data: config.url === getBlocklist ? { content: addresses } : { message: "The blocklist has changed." },
  }));
  renderAt("/firewall", <Route path="/firewall" element={<Blocklist />} />, loggedInUser("Admin"));
});

afterEach(cleanup);

describe("Blocklist", () => {
  it("shows who blocked each address and when, with a link to the rejected account", async () => {
    expect(await screen.findByText("2 Jan 2026 · by kecske")).toBeDefined();
    expect(screen.getByText("Rejected spam-bot · 1 Jan 2026 · by anna")).toBeDefined();

    expect(screen.getByRole("link", { name: /1\.1\.1\.1/ }).getAttribute("href")).toBe("/user-accounts?account=7");
    expect(screen.queryByRole("link", { name: /9\.9\.9\.9/ })).toBeNull();
  });

  it("blocks the typed address, says so, loads the list again and empties the field", async () => {
    await userEvent.type(screen.getByLabelText("IPv4 address"), "1.2.3.4");
    await userEvent.click(screen.getByRole("button", { name: "Block the address" }));

    await waitFor(() => expect(sentRequests()).toEqual([
      ["get", getBlocklist],
      ["post", `${backendUrl}/Security/AddToBlocklist?address=1.2.3.4`],
      ["get", getBlocklist],
    ]));
    expect(LogTools.setSuccessNotification).toHaveBeenCalledExactlyOnceWith("The blocklist has changed.");
    expect(screen.getByLabelText<HTMLInputElement>("IPv4 address").value).toBe("");
  });

  it("removes an address, says so and loads the list again", async () => {
    await userEvent.click(await screen.findByRole("button", { name: "Remove 1.1.1.1" }));

    await waitFor(() => expect(sentRequests()).toEqual([
      ["get", getBlocklist],
      ["delete", `${backendUrl}/Security/RemoveFromBlocklist?address=1.1.1.1`],
      ["get", getBlocklist],
    ]));
    expect(LogTools.setSuccessNotification).toHaveBeenCalledExactlyOnceWith("The blocklist has changed.");
  });

  function sentRequests(): Array<[string | undefined, string | undefined]> {
    return requests.map((request) => [request.method, request.url]);
  }
});
