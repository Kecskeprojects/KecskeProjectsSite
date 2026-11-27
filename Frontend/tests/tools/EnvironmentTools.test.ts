import { afterEach, describe, expect, it, vi } from "vitest";
import EnvironmentTools from "../../src/tools/EnvironmentTools";

afterEach(() => {
  vi.unstubAllEnvs();
});

// VITE_MAX_FILE_UPLOAD_SIZE_IN_GB is the upload chunk size
describe("getFileSizeLimit", () => {
  it("reads the chunk size in GB", () => {
    vi.stubEnv("VITE_MAX_FILE_UPLOAD_SIZE_IN_GB", "0.5");

    expect(EnvironmentTools.getFileSizeLimit()).toBe(0.5);
  });

  // A zero chunk size would never finish an upload
  it.each(["", "0", "abc"])("rejects %j", (value) => {
    vi.stubEnv("VITE_MAX_FILE_UPLOAD_SIZE_IN_GB", value);

    expect(() => EnvironmentTools.getFileSizeLimit()).toThrow();
  });
});

describe("getBackendRoute", () => {
  it("reads the backend URL", () => {
    vi.stubEnv("VITE_BACKEND_URL", "https://example.com/api");

    expect(EnvironmentTools.getBackendRoute()).toBe("https://example.com/api");
  });

  it("rejects a missing URL", () => {
    vi.stubEnv("VITE_BACKEND_URL", "");

    expect(() => EnvironmentTools.getBackendRoute()).toThrow();
  });
});

describe("IsProduction", () => {
  it("is true only in Vite's production mode", () => {
    vi.stubEnv("MODE", "production");
    expect(EnvironmentTools.IsProduction()).toBe(true);

    vi.stubEnv("MODE", "development");
    expect(EnvironmentTools.IsProduction()).toBe(false);
  });
});
