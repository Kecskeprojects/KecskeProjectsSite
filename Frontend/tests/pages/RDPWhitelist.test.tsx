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
import { answer, answerEveryRequestWith, requests, sentRequests } from "../mocks/AxiosMock";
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
      : { message: "The address will be allowed in a few seconds." },
  }));
  renderAt("/firewall", <Route path="/firewall" element={<RDPWhitelist />} />, loggedInUser("Admin"));
});

afterEach(cleanup);

// The first form is for the caller's own address
async function typePassword(formIndex: 0 | 1): Promise<void> {
  await userEvent.type(screen.getAllByLabelText("Current password")[formIndex], "correct horse");
}

describe("RDPWhitelist", () => {
  it("shows the caller's own address, and the allowed ones with their time", async () => {
    await waitFor(() => expect(screen.getByLabelText("Address").textContent).toBe("5.6.7.8"));

    const headings = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
    expect(headings).toEqual(["Allowed now", "9.9.9.9", "1.1.1.1"]);
    expect(screen.getByText("Time is up · by anna")).toBeDefined();
    expect(screen.getByText(/^Until 2 Jan 2999, .+ · by kecske$/)).toBeDefined();
  });

  it("allows the typed address, says so, loads the list again and empties the field", async () => {
    await userEvent.type(screen.getByLabelText("IPv4 address"), "1.2.3.4");
    await typePassword(1);
    await userEvent.click(screen.getByRole("button", { name: "Allow the address" }));

    await waitFor(() => expect(sentRequests()).toEqual([
      ["get", getRDPWhitelist],
      ["post", addAddress],
      ["get", getRDPWhitelist],
    ]));
    expect(Object.fromEntries(requests[1].data as FormData)).toEqual({ currentPassword: "correct horse", address: "1.2.3.4" });
    expect(LogTools.setSuccessNotification).toHaveBeenCalledWith("The address will be allowed in a few seconds.");
    expect(screen.getByLabelText<HTMLInputElement>("IPv4 address").value).toBe("");
  });

  // To correct it
  it("keeps the typed address when it is refused", async () => {
    await screen.findByText("5.6.7.8");
    answerEveryRequestWith(400, { error: "'1.2.3.04' is not an IPv4 address." });

    await userEvent.type(screen.getByLabelText("IPv4 address"), "1.2.3.04");
    await typePassword(1);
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
    await typePassword(0);
    await userEvent.click(screen.getByRole("button", { name: "Allow my address" }));

    await waitFor(() => expect(LogTools.setSuccessNotification).toHaveBeenCalledOnce());
    expect(Object.fromEntries(requests[1].data as FormData)).toEqual({ currentPassword: "correct horse" });
  });
});
