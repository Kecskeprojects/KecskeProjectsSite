import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Constants from "../../src/enum/Constants";
import ResponseObject from "../../src/models/ResponseObject";
import BaseService from "../../src/services/BaseService";
import EnvironmentTools from "../../src/tools/EnvironmentTools";
import LogTools from "../../src/tools/LogTools";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { catchNotifications } from "../common/Notifications";
import { answer, answerEveryRequestWith as answerWith, requests } from "../mocks/AxiosMock";

const replaceLocation = vi.fn();

setUpFakeBackend();

beforeEach(() => {
  catchNotifications();
  vi.stubGlobal("window", { location: { replace: replaceLocation } });
});

afterEach(() => {
  vi.unstubAllGlobals();
  replaceLocation.mockReset();
});

describe("requests", () => {
  it("go to the backend with the query and the login cookie, and return the body", async () => {
    answerWith(200, { content: ["a"] });

    const body = await BaseService.Get("/File/GetFileList", { offset: 0 });

    expect(requests[0].url).toBe(`${backendUrl}/File/GetFileList?offset=0`);
    expect(requests[0].method).toBe("get");
    expect(requests[0].withCredentials).toBe(true);
    expect(body).toEqual({ content: ["a"] });
  });

  // So a component can tell the backend's answer from a model a service built out of one, as EditWindowBase does. The
  // JSON was only cast to the type before (fixed 2026-11-27)
  it.each([
    ["an answer", 200, { message: "Saved." }],
    ["an error status", 409, { error: "Username already exists." }],
  ])("return %s as a ResponseObject", async (_, status, data) => {
    answerWith(status, data);

    const body = await BaseService.Post("/Account/Register");

    expect(body).toBeInstanceOf(ResponseObject);
    expect(body).toEqual(data);
  });

  it("return no response as a ResponseObject too", async () => {
    answer(() => "no response");

    expect(await BaseService.Get("/File/GetFileList")).toBeInstanceOf(ResponseObject);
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

  // Without an error it would pass for a success, and a sign-out that failed would look like one
  it.each([
    ["an empty answer", 500, ""],
    ["a page of IIS itself", 503, "<html>Service Unavailable</html>"],
  ])("show a general error for %s, and return it", async (_, status, data) => {
    answerWith(status, data);

    const body = await BaseService.Post("/Account/Logout");

    expect(LogTools.setErrorNotification).toHaveBeenCalledExactlyOnceWith(Constants.UnexpectedError);
    expect(body).toEqual({ error: Constants.UnexpectedError });
  });

  it("show any other error of the login state check", async () => {
    answerWith(500, "");

    await BaseService.Get(Constants.GetUserStateEndpoint);

    expect(LogTools.setErrorNotification).toHaveBeenCalledWith(Constants.UnexpectedError);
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
  it("say nothing when the caller cancelled the request", async () => {
    const controller = new AbortController();
    controller.abort();

    await BaseService.Post("/File/Upload", null, undefined, undefined, undefined, controller.signal);

    expect(LogTools.setErrorNotification).not.toHaveBeenCalled();
  });

  // The user learns why the page stays empty, and callers that read the result's message or content don't throw
  it("tell the user and return the error when the backend doesn't answer", async () => {
    answer(() => "no response");

    const body = await BaseService.Get("/FileDirectory/GetCategories");

    expect(LogTools.setErrorNotification).toHaveBeenCalledWith(Constants.NoResponseError);
    expect(body).toEqual({ error: Constants.NoResponseError });
    expect(replaceLocation).not.toHaveBeenCalled();
  });

  // The caller's catch shows it
  it("throw an error from before the request with its own text", async () => {
    vi.spyOn(EnvironmentTools, "getBackendRoute").mockImplementation(() => {
      throw Error("Backend route parameter is incorrect!");
    });

    await expect(BaseService.Get("/FileDirectory/GetCategories")).rejects.toThrow("Backend route parameter is incorrect!");
  });
});
