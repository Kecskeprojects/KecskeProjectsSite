// @vitest-environment jsdom
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Route } from "react-router-dom";
import Constants from "../../src/enum/Constants";
import Login from "../../src/pages/Login";
import LogTools from "../../src/tools/LogTools";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { catchNotifications } from "../common/Notifications";
import { loggedInUser, renderAt } from "../common/Rendering";
import { answerEveryRequestWith, requests } from "../mocks/AxiosMock";

const routes = (
  <>
    <Route path="/login" element={<Login />} />
    <Route path="/" element={<p>Home page</p>} />
  </>
);

setUpFakeBackend();
beforeEach(catchNotifications);
afterEach(cleanup);

async function logIn(userName: string, password: string): Promise<void> {
  await userEvent.type(screen.getByLabelText("Username"), userName);
  await userEvent.type(screen.getByLabelText("Password"), password);
  await userEvent.click(screen.getByRole("button", { name: "Login" }));
}

describe("Login", () => {
  it("sends an account that is logged in already to the home page", () => {
    renderAt("/login", routes, loggedInUser());

    expect(screen.getByText("Home page")).toBeDefined();
    expect(screen.getByTestId("location").textContent).toBe("/");
  });

  // BaseService sends a request that got a 401 here with the flag; without the flag removed, a refresh would say it again
  it("tells a visitor whose login expired, once, and takes the flag out of the address", async () => {
    renderAt("/login?expired=true", routes);

    await waitFor(() => expect(screen.getByTestId("location").textContent).toBe("/login"));
    expect(LogTools.setInfoNotification).toHaveBeenCalledOnce();
    expect(LogTools.setInfoNotification).toHaveBeenCalledWith("Your session has expired. Please log in again.");
  });

  it("says nothing about an expired login on a plain visit", () => {
    renderAt("/login", routes);

    expect(LogTools.setInfoNotification).not.toHaveBeenCalled();
  });

  it("logs in and goes to the home page", async () => {
    answerEveryRequestWith(200, { content: { accountId: 1, userName: "kecske", roles: ["Admin"] } });
    renderAt("/login", routes);

    await logIn("kecske", "correct horse");

    expect(await screen.findByText("Home page")).toBeDefined();
    expect(requests[0].url).toBe(`${backendUrl}${Constants.LoginEndpoint}`);
    expect(requests[0].method).toBe("post");
  });

  it("stays on the login page after a wrong password, with the backend's reason shown", async () => {
    answerEveryRequestWith(401, { error: "Username or Password incorrect!" });
    renderAt("/login", routes);

    await logIn("kecske", "wrong password");

    await waitFor(() => expect(LogTools.setErrorNotification).toHaveBeenCalledWith("Username or Password incorrect!"));
    expect(screen.getByTestId("location").textContent).toBe("/login");
    expect(screen.queryByText("Home page")).toBeNull();
  });
});
