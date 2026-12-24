// @vitest-environment jsdom
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Route } from "react-router-dom";
import Firewall from "../../src/pages/Firewall";
import LogTools from "../../src/tools/LogTools";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { catchNotifications } from "../common/Notifications";
import { loggedInUser, renderAt } from "../common/Rendering";
import { answer, requests } from "../mocks/AxiosMock";

const addAddress = `${backendUrl}/Security/AddToWhitelist`;

setUpFakeBackend();

beforeEach(() => {
  catchNotifications();
  answer((config) => ({
    status: 200,
    data: config.url === `${backendUrl}/Security/GetWhitelist`
      ? { content: { ownAddress: "5.6.7.8" } }
      : { message: "Firewall rule updated successfully." },
  }));
  renderAt("/firewall", <Route path="/firewall" element={<Firewall />} />, loggedInUser("Admin"));
});

afterEach(cleanup);

describe("Firewall", () => {
  it("shows the caller's own address", async () => {
    expect(await screen.findByText("5.6.7.8")).toBeDefined();
  });

  it("allows the typed address and says so", async () => {
    await userEvent.type(screen.getByLabelText("IPv4 address"), "1.2.3.4");
    await userEvent.click(screen.getByRole("button", { name: "Allow the address" }));

    await waitFor(() => expect(LogTools.setSuccessNotification).toHaveBeenCalledWith("Firewall rule updated successfully."));
    expect(requests.at(-1)?.url).toBe(`${addAddress}?address=1.2.3.4`);
    expect(requests.at(-1)?.method).toBe("post");
  });

  // Without an address the backend allows the one the request comes from, whatever is in the field
  it("sends no address for the caller's own", async () => {
    await userEvent.type(screen.getByLabelText("IPv4 address"), "1.2.3.4");
    await userEvent.click(screen.getByRole("button", { name: "Allow my address" }));

    await waitFor(() => expect(LogTools.setSuccessNotification).toHaveBeenCalledOnce());
    expect(requests.at(-1)?.url).toBe(addAddress);
  });
});
