import axios, { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Constants from "../../src/enum/Constants";
import BaseService from "../../src/services/BaseService";
import EnvironmentTools from "../../src/tools/EnvironmentTools";
import LogTools from "../../src/tools/LogTools";

// The real axios, with an adapter in place of the network: it records each request and answers with the given status
const originalAdapter = axios.defaults.adapter;
let requests: Array<InternalAxiosRequestConfig>;
const replaceLocation = vi.fn();

function answerWith(status: number, data: unknown) {
  axios.defaults.adapter = (config) => {
    requests.push(config);
    const response: AxiosResponse = { data, status, statusText: "", headers: {}, config };

    // As axios's own adapters do: validateStatus decides between a response and an AxiosError
    return config.validateStatus?.(status)
      ? Promise.resolve(response)
      : Promise.reject(new AxiosError("Request failed", AxiosError.ERR_BAD_RESPONSE, config, {}, response));
  };
}

function answerNothing() {
  axios.defaults.adapter = (config) => {
    requests.push(config);
    return Promise.reject(new AxiosError("Network Error", AxiosError.ERR_NETWORK, config, {}));
  };
}

beforeEach(() => {
  requests = [];
  vi.spyOn(EnvironmentTools, "getBackendRoute").mockReturnValue("https://example.com/api");
  vi.spyOn(LogTools, "DebugLog").mockImplementation(() => {});
  vi.spyOn(LogTools, "setErrorNotification").mockImplementation(() => {});
  vi.stubGlobal("window", { location: { replace: replaceLocation } });
});

afterEach(() => {
  axios.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  replaceLocation.mockReset();
});

describe("requests", () => {
  it("go to the backend with the query and the login cookie, and return the body", async () => {
    answerWith(200, { content: ["a"] });

    const body = await BaseService.Get("/File/GetFileList", { offset: 0 });

    expect(requests[0].url).toBe("https://example.com/api/File/GetFileList?offset=0");
    expect(requests[0].method).toBe("get");
    expect(requests[0].withCredentials).toBe(true);
    expect(body).toEqual({ content: ["a"] });
  });

  it("get a leading slash when the route has none", async () => {
    answerWith(200, {});

    await BaseService.Post("File/Upload");

    expect(requests[0].url).toBe("https://example.com/api/File/Upload");
    expect(requests[0].method).toBe("post");
  });
});

describe("error responses", () => {
  // The session has expired, so the user is sent to log in again
  it("show the error of a 401 and go to the login page", async () => {
    answerWith(401, { error: "You are not logged in!" });

    const body = await BaseService.Get("/FileDirectory/GetCategories");

    expect(LogTools.setErrorNotification).toHaveBeenCalledWith("You are not logged in!");
    expect(replaceLocation).toHaveBeenCalledWith(`${Constants.LoginRoute}?expired=true`);
    expect(body).toEqual({ error: "You are not logged in!" });
  });

  // App.tsx asks on every load whether someone is logged in; a 401 there is only the answer "no"
  it("say nothing and stay on the page for a 401 from the login state check", async () => {
    answerWith(401, { error: "You are not logged in!" });

    await BaseService.Get(Constants.GetUserStateEndpoint);

    expect(LogTools.setErrorNotification).not.toHaveBeenCalled();
    expect(replaceLocation).not.toHaveBeenCalled();
  });

  it("show the error of a failed login but stay on the login page", async () => {
    answerWith(401, { error: "Username or Password incorrect!" });

    await BaseService.Post(Constants.LoginEndpoint);

    expect(LogTools.setErrorNotification).toHaveBeenCalledWith("Username or Password incorrect!");
    expect(replaceLocation).not.toHaveBeenCalled();
  });

  // A missing role must not log the user out
  it("show the error of a 403 and keep the user where they are", async () => {
    answerWith(403, { error: "You do not have the right roles for this page!" });

    const body = await BaseService.Get("/Account/GetUsers");

    expect(LogTools.setErrorNotification).toHaveBeenCalledWith("You do not have the right roles for this page!");
    expect(replaceLocation).not.toHaveBeenCalled();
    expect(body).toEqual({ error: "You do not have the right roles for this page!" });
  });
});

describe("failures without a response", () => {
  // The user learns why the page stays empty, and callers that read the result's message or content don't throw
  it("tell the user and return the error when the backend doesn't answer", async () => {
    answerNothing();

    const body = await BaseService.Get("/FileDirectory/GetCategories");

    expect(LogTools.setErrorNotification).toHaveBeenCalledWith(BaseService.NoResponseError);
    expect(body).toEqual({ error: BaseService.NoResponseError });
    expect(replaceLocation).not.toHaveBeenCalled();
  });

  it("report an error before the request is sent", async () => {
    vi.spyOn(EnvironmentTools, "getBackendRoute").mockImplementation(() => {
      throw Error("Backend route parameter is incorrect!");
    });

    const body = await BaseService.Get("/FileDirectory/GetCategories");

    expect(LogTools.setErrorNotification).toHaveBeenCalledWith("Unexpected error before request!");
    expect(body).toEqual({ error: "Unexpected error before request!" });
  });
});
