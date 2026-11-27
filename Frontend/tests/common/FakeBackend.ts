import { afterEach, beforeEach, vi } from "vitest";
import EnvironmentTools from "../../src/tools/EnvironmentTools";
import LogTools from "../../src/tools/LogTools";
import { restoreAxios } from "../mocks/AxiosMock";

// The backend URL the tests' requests go to. AxiosMock answers them in memory, so nothing reaches it
export const backendUrl = "https://example.com/api";

// Call once at the top of a test file whose code sends requests. Before each test the backend URL is backendUrl, so the
// result doesn't depend on the local .env, and DebugLog writes nothing; after each test the axios fake and every spy
// are undone
export function setUpFakeBackend(): void {
  beforeEach(() => {
    vi.spyOn(EnvironmentTools, "getBackendRoute").mockReturnValue(backendUrl);
    vi.spyOn(LogTools, "DebugLog").mockImplementation(() => {});
  });

  afterEach(() => {
    restoreAxios();
    vi.restoreAllMocks();
  });
}
