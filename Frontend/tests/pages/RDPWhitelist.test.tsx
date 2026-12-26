// @vitest-environment jsdom
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Route } from "react-router-dom";
import RDPWhitelist from "../../src/pages/RDPWhitelist";
import LogTools from "../../src/tools/LogTools";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { catchNotifications } from "../common/Notifications";
import { loggedInUser, renderAt } from "../common/Rendering";
import { answer, answerEveryRequestWith, requests } from "../mocks/AxiosMock";
import { setUpFakeIntersections } from "../mocks/IntersectionMock";

const addAddress = `${backendUrl}/Security/AddToRDPWhitelist`;
const getRDPWhitelist = `${backendUrl}/Security/GetRDPWhitelist`;

// The first one's time is up
const addresses = [
  { ipAddress: "9.9.9.9", userName: "anna", expiresOnUtc: "2020-01-02T03:04:05Z" },
  { ipAddress: "1.1.1.1", userName: "kecske", expiresOnUtc: "2999-01-02T03:04:05Z" },
];

setUpFakeBackend();
setUpFakeIntersections();

beforeEach(() => {
  catchNotifications();
  answer((config) => ({
    status: 200,
    data: config.url === getRDPWhitelist
      ? { content: { ownAddress: "5.6.7.8", addresses } }
      : { message: "Firewall rule updated successfully." },
  }));
  renderAt("/firewall", <Route path="/firewall" element={<RDPWhitelist />} />, loggedInUser("Admin"));
});

afterEach(cleanup);

describe("RDPWhitelist", () => {
  it("shows the caller's own address, and the allowed ones with their time", async () => {
    expect(await screen.findByText("5.6.7.8")).toBeDefined();

    expect(screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual(["9.9.9.9", "1.1.1.1"]);
    expect(screen.getByText("Time is up · by anna")).toBeDefined();
    expect(screen.getByText(/^Until 2 Jan 2999, .+ · by kecske$/)).toBeDefined();
  });

  it("allows the typed address, says so, loads the list again and empties the field", async () => {
    await userEvent.type(screen.getByLabelText("IPv4 address"), "1.2.3.4");
    await userEvent.click(screen.getByRole("button", { name: "Allow the address" }));

    await waitFor(() => expect(sentRequests()).toEqual([
      ["get", getRDPWhitelist],
      ["post", `${addAddress}?address=1.2.3.4`],
      ["get", getRDPWhitelist],
    ]));
    expect(LogTools.setSuccessNotification).toHaveBeenCalledWith("Firewall rule updated successfully.");
    expect(screen.getByLabelText<HTMLInputElement>("IPv4 address").value).toBe("");
  });

  // To correct it
  it("keeps the typed address when it is refused", async () => {
    await screen.findByText("5.6.7.8");
    answerEveryRequestWith(400, { error: "'1.2.3.04' is not an IPv4 address." });

    await userEvent.type(screen.getByLabelText("IPv4 address"), "1.2.3.04");
    await userEvent.click(screen.getByRole("button", { name: "Allow the address" }));

    await waitFor(() => expect(LogTools.setErrorNotification).toHaveBeenCalledOnce());
    expect(screen.getByLabelText<HTMLInputElement>("IPv4 address").value).toBe("1.2.3.04");
    expect(sentRequests()).toHaveLength(1);
  });

  it("removes an address and loads the list again, and keeps one still being typed", async () => {
    await userEvent.type(screen.getByLabelText("IPv4 address"), "1.2.3");
    await userEvent.click(await screen.findByRole("button", { name: "Remove 1.1.1.1" }));

    await waitFor(() => expect(sentRequests()).toEqual([
      ["get", getRDPWhitelist],
      ["delete", `${backendUrl}/Security/RemoveFromRDPWhitelist?address=1.1.1.1`],
      ["get", getRDPWhitelist],
    ]));
    expect(LogTools.setSuccessNotification).toHaveBeenCalledOnce();
    expect(screen.getByLabelText<HTMLInputElement>("IPv4 address").value).toBe("1.2.3");
  });

  // Without an address the backend allows the one the request comes from, whatever is in the field
  it("sends no address for the caller's own", async () => {
    await userEvent.type(screen.getByLabelText("IPv4 address"), "1.2.3.4");
    await userEvent.click(screen.getByRole("button", { name: "Allow my address" }));

    await waitFor(() => expect(LogTools.setSuccessNotification).toHaveBeenCalledOnce());
    expect(sentRequests()).toContainEqual(["post", addAddress]);
  });

  function sentRequests(): Array<[string | undefined, string | undefined]> {
    return requests.map((request) => [request.method, request.url]);
  }
});
