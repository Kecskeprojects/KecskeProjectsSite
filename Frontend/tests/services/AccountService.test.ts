import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Constants from "../../src/enum/Constants";
import UserData from "../../src/models/UserData";
import AccountService from "../../src/services/AccountService";
import LogTools from "../../src/tools/LogTools";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { catchNotifications } from "../common/Notifications";
import { answerEveryRequestWith, requests } from "../mocks/AxiosMock";

const replaceLocation = vi.fn();
const account = { accountId: 7, userName: "kecske", roles: ["Admin"] };

setUpFakeBackend();

beforeEach(() => {
  catchNotifications();
  vi.stubGlobal("window", { location: { replace: replaceLocation } });
});

afterEach(() => {
  vi.unstubAllGlobals();
  replaceLocation.mockReset();
});

function loginForm(): FormData {
  const form = new FormData();
  form.append("username", "kecske");
  form.append("password", "correct horse");
  return form;
}

// App.tsx asks once on load who is logged in
describe("GetLoggedInUser", () => {
  it("builds the logged-in user from the backend's account", async () => {
    answerEveryRequestWith(200, { content: account });

    const user = await AccountService.GetLoggedInUser();

    expect(requests[0].url).toBe(`${backendUrl}${Constants.GetUserStateEndpoint}`);
    expect(requests[0].method).toBe("get");
    expect(user).toBeInstanceOf(UserData);
    expect(user.AccountId).toBe(7);
    expect(user.UserName).toBe("kecske");
    expect(user.hasRole("Admin")).toBe(true);
  });

  // Not being logged in is an answer here, not an error: no message, and no redirect to the login page
  it("gives an empty user, quietly, when nobody is logged in", async () => {
    answerEveryRequestWith(401, { error: "You are not logged in!" });

    const user = await AccountService.GetLoggedInUser();

    expect(user.AccountId).toBeUndefined();
    expect(LogTools.setErrorNotification).not.toHaveBeenCalled();
    expect(replaceLocation).not.toHaveBeenCalled();
  });
});

describe("Login", () => {
  it("posts the form and builds the user from the answer", async () => {
    answerEveryRequestWith(200, { content: account });
    const form = loginForm();

    const user = await AccountService.Login(form);

    expect(requests[0].url).toBe(`${backendUrl}${Constants.LoginEndpoint}`);
    expect(requests[0].method).toBe("post");
    expect(requests[0].data).toBe(form);
    expect(user.UserName).toBe("kecske");
  });

  it("gives an empty user and shows the error for a wrong password, without leaving the page", async () => {
    answerEveryRequestWith(401, { error: "Username or Password incorrect!" });

    const user = await AccountService.Login(loginForm());

    expect(user.AccountId).toBeUndefined();
    expect(LogTools.setErrorNotification).toHaveBeenCalledWith("Username or Password incorrect!");
    expect(replaceLocation).not.toHaveBeenCalled();
  });
});

describe("Register, ResetPassword and Logout", () => {
  it("posts the registration form and returns the answer with the secret key", async () => {
    answerEveryRequestWith(200, { content: "0b1c2d3e-0000-4000-8000-000000000000" });
    const form = loginForm();

    const response = await AccountService.Register(form);

    expect(requests[0].url).toBe(`${backendUrl}/Account/Register`);
    expect(requests[0].data).toBe(form);
    expect(response.content).toBe("0b1c2d3e-0000-4000-8000-000000000000");
  });

  it("puts the reset form and returns the message", async () => {
    answerEveryRequestWith(200, { message: "Your password has been reset!" });
    const form = loginForm();

    const response = await AccountService.ResetPassword(form);

    expect(requests[0].url).toBe(`${backendUrl}/Account/ResetPassword`);
    expect(requests[0].method).toBe("put");
    expect(requests[0].data).toBe(form);
    expect(response.message).toBe("Your password has been reset!");
  });

  it("posts the logout and returns the message", async () => {
    answerEveryRequestWith(200, { message: "You have been logged out!" });

    const response = await AccountService.Logout();

    expect(requests[0].url).toBe(`${backendUrl}/Account/Logout`);
    expect(requests[0].method).toBe("post");
    expect(response.message).toBe("You have been logged out!");
  });
});
