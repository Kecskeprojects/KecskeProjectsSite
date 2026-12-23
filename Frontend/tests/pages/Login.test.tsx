// @vitest-environment jsdom
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Route } from "react-router-dom";
import Constants from "../../src/enum/Constants";
import LoginScene from "../../src/layout/LoginScene";
import Login from "../../src/pages/Login";
import LogTools from "../../src/tools/LogTools";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { catchNotifications } from "../common/Notifications";
import { renderAt } from "../common/Rendering";
import { answerEveryRequestWith, requests } from "../mocks/AxiosMock";

// In the scene, as in App: it is what leaves for the home page after a login
const routes = (
  <>
    <Route element={<LoginScene />}>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<p>Register page</p>} />
      <Route path="/reset-password" element={<p>Reset page</p>} />
    </Route>
    <Route path="/" element={<p>Home page</p>} />
  </>
);

setUpFakeBackend();
beforeEach(catchNotifications);
afterEach(cleanup);

async function logIn(userName: string, password: string): Promise<void> {
  await userEvent.type(screen.getByLabelText("User name"), userName);
  await userEvent.type(screen.getByLabelText("Password"), password);
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("Login", () => {
  it.each([
    ["New here? Create an account", "Register page"],
    ["Forgot password", "Reset page"],
  ])("leads with %s to the %s", async (link, page) => {
    renderAt("/login", routes);

    await userEvent.click(screen.getByRole("link", { name: link }));

    expect(screen.getByText(page)).toBeDefined();
  });

  // BaseService sends a request that got a 401 here with the flag; without the flag removed, a refresh would say it again
  it("tells a visitor whose login expired, once, and takes the flag out of the address", async () => {
    renderAt("/login?expired=true", routes);

    await waitFor(() => expect(screen.getByTestId("location").textContent).toBe("/login"));
    expect(LogTools.setInfoNotification).toHaveBeenCalledOnce();
    expect(LogTools.setInfoNotification).toHaveBeenCalledWith("Your session has expired. Please sign in again.");
  });

  it("says nothing about an expired login on a plain visit", () => {
    renderAt("/login", routes);

    expect(LogTools.setInfoNotification).not.toHaveBeenCalled();
  });

  it("logs in and goes to the home page", async () => {
    answerEveryRequestWith(200, { content: { accountId: 1, userName: "kecske", roles: ["Admin"] } });
    renderAt("/login", routes);

    await userEvent.click(screen.getByLabelText("Remember this device"));
    await logIn("kecske", "correct horse");

    expect(await screen.findByText("Home page")).toBeDefined();
    expect(requests[0].url).toBe(`${backendUrl}${Constants.LoginEndpoint}`);
    expect(requests[0].method).toBe("post");
    const form = requests[0].data as FormData;
    expect([...form.entries()]).toEqual([
      ["username", "kecske"],
      ["password", "correct horse"],
      ["rememberMe", "true"],
    ]);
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
