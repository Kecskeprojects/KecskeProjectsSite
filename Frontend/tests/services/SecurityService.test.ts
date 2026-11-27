import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SecurityService from "../../src/services/SecurityService";
import EnvironmentTools from "../../src/tools/EnvironmentTools";
import LogTools from "../../src/tools/LogTools";
import { answerEveryRequestWith, requests, restoreAxios } from "../mocks/AxiosMock";

beforeEach(() => {
  vi.spyOn(EnvironmentTools, "getBackendRoute").mockReturnValue("https://example.com/api");
  vi.spyOn(LogTools, "DebugLog").mockImplementation(() => {});
});

afterEach(() => {
  restoreAxios();
  vi.restoreAllMocks();
});

describe("AddAddressToRule", () => {
  it("sends the typed address", async () => {
    answerEveryRequestWith(200, { message: "Firewall rule updated successfully." });

    const response = await SecurityService.AddAddressToRule("1.2.3.4");

    expect(requests[0].url).toBe("https://example.com/api/Security/AddAddressToRule?address=1.2.3.4");
    expect(requests[0].method).toBe("post");
    expect(response.message).toBe("Firewall rule updated successfully.");
  });

  // Without an address the backend whitelists the address the request comes from
  it.each([undefined, ""])("sends no address for %j, so the backend uses the caller's", async (address) => {
    answerEveryRequestWith(200, { message: "Firewall rule updated successfully." });

    await SecurityService.AddAddressToRule(address);

    expect(requests[0].url).toBe("https://example.com/api/Security/AddAddressToRule");
  });
});
