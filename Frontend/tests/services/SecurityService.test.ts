import { describe, expect, it } from "vitest";
import SecurityService from "../../src/services/SecurityService";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { answerEveryRequestWith, requests } from "../mocks/AxiosMock";

setUpFakeBackend();

describe("AddToWhitelist", () => {
  it("sends the typed address", async () => {
    answerEveryRequestWith(200, { message: "Firewall rule updated successfully." });

    const response = await SecurityService.AddToWhitelist("1.2.3.4");

    expect(requests[0].url).toBe(`${backendUrl}/Security/AddToWhitelist?address=1.2.3.4`);
    expect(requests[0].method).toBe("post");
    expect(response.message).toBe("Firewall rule updated successfully.");
  });

  // Without an address the backend whitelists the address the request comes from
  it.each([undefined, ""])("sends no address for %j, so the backend uses the caller's", async (address) => {
    answerEveryRequestWith(200, { message: "Firewall rule updated successfully." });

    await SecurityService.AddToWhitelist(address);

    expect(requests[0].url).toBe(`${backendUrl}/Security/AddToWhitelist`);
  });
});
