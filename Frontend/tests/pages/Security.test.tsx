// @vitest-environment jsdom
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Route } from "react-router-dom";
import Security from "../../src/pages/Security";
import LogTools from "../../src/tools/LogTools";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { catchNotifications } from "../common/Notifications";
import { loggedInUser, renderAt } from "../common/Rendering";
import { answerEveryRequestWith, requests } from "../mocks/AxiosMock";

const endpoint = `${backendUrl}/Security/AddAddressToRule`;

setUpFakeBackend();

beforeEach(() => {
  catchNotifications();
  renderAt("/security", <Route path="/security" element={<Security />} />, loggedInUser("Admin"));
});

afterEach(cleanup);

describe("Security", () => {
  it("whitelists the typed address and says so", async () => {
    answerEveryRequestWith(200, { message: "Firewall rule updated successfully." });

    await userEvent.type(screen.getByLabelText("IP Address:"), "1.2.3.4");
    await userEvent.click(screen.getByRole("button", { name: "Add IP" }));

    await waitFor(() => expect(LogTools.setSuccessNotification).toHaveBeenCalledWith("Firewall rule updated successfully."));
    expect(requests[0].url).toBe(`${endpoint}?address=1.2.3.4`);
    expect(requests[0].method).toBe("post");
  });

  // Without an address the backend whitelists the one the request comes from, whatever is in the field
  it("sends no address for Add My IP", async () => {
    answerEveryRequestWith(200, { message: "Firewall rule updated successfully." });

    await userEvent.type(screen.getByLabelText("IP Address:"), "1.2.3.4");
    await userEvent.click(screen.getByRole("button", { name: "Add My IP" }));

    await waitFor(() => expect(LogTools.setSuccessNotification).toHaveBeenCalledOnce());
    expect(requests[0].url).toBe(endpoint);
  });

  it("shows the backend's reason and no success when the address is refused", async () => {
    answerEveryRequestWith(400, { error: "'1.2.3.04' is not an IPv4 address. Only IPv4 addresses can be whitelisted." });

    await userEvent.type(screen.getByLabelText("IP Address:"), "1.2.3.04");
    await userEvent.click(screen.getByRole("button", { name: "Add IP" }));

    await waitFor(() => expect(LogTools.setErrorNotification).toHaveBeenCalledWith(
      "'1.2.3.04' is not an IPv4 address. Only IPv4 addresses can be whitelisted.",
    ));
    expect(LogTools.setSuccessNotification).not.toHaveBeenCalled();
  });
});
