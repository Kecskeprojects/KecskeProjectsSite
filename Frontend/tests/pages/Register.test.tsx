// @vitest-environment jsdom
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Route } from "react-router-dom";
import Register from "../../src/pages/Register";
import LogTools from "../../src/tools/LogTools";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { catchNotifications } from "../common/Notifications";
import { renderAt } from "../common/Rendering";
import { answerEveryRequestWith, requests } from "../mocks/AxiosMock";

const secretKey = "0b1c2d3e-0000-4000-8000-000000000000";

setUpFakeBackend();
beforeEach(() => {
  catchNotifications();
  renderAt(
    "/register",
    <>
      <Route path="/register" element={<Register />} />
      <Route path="/login" element={<p>Login page</p>} />
    </>,
  );
});
afterEach(cleanup);

async function register(): Promise<void> {
  await userEvent.type(screen.getByLabelText("User name"), "kecske");
  await userEvent.type(screen.getByLabelText("Password"), "correct horse");
  await userEvent.click(screen.getByRole("button", { name: "Create account" }));
}

describe("Register", () => {
  it("shows the new account's secret key in place of the form", async () => {
    answerEveryRequestWith(200, { content: secretKey });

    await register();

    expect(await screen.findByText(secretKey)).toBeDefined();
    expect(screen.queryByRole("button", { name: "Create account" })).toBeNull();
    expect(requests[0].url).toBe(`${backendUrl}/Account/Register`);
    const form = requests[0].data as FormData;
    expect([...form.entries()]).toEqual([
      ["username", "kecske"],
      ["password", "correct horse"],
    ]);
  });

  it("keeps the form, with what was typed, when the name is taken", async () => {
    answerEveryRequestWith(409, { error: "Username already exists." });

    await register();

    await waitFor(() => expect(LogTools.setErrorNotification).toHaveBeenCalledWith("Username already exists."));
    expect(screen.getByLabelText<HTMLInputElement>("User name").value).toBe("kecske");
  });

  it("leads back to the login page", async () => {
    await userEvent.click(screen.getByRole("link", { name: "Back to sign in" }));

    expect(screen.getByText("Login page")).toBeDefined();
  });
});
