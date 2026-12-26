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
    expect(user.hasRoles(["Admin"])).toBe(true);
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
