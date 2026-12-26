// @vitest-environment jsdom
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Route } from "react-router-dom";
import Register from "../../src/pages/Register";
import LogTools from "../../src/tools/LogTools";
import { setUpFakeBackend } from "../common/FakeBackend";
import { catchNotifications } from "../common/Notifications";
import { renderAt } from "../common/Rendering";
import { answerEveryRequestWith } from "../mocks/AxiosMock";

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

// The key of a new account is in a dialog: Register.browser.test.tsx
describe("Register", () => {
  it("keeps the form, with what was typed, when the name is taken", async () => {
    answerEveryRequestWith(409, { error: "Username already exists." });

    await userEvent.type(screen.getByLabelText("User name"), "kecske");
    await userEvent.type(screen.getByLabelText("Password"), "correct horse");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => expect(LogTools.setErrorNotification).toHaveBeenCalledWith("Username already exists."));
    expect(screen.getByLabelText<HTMLInputElement>("User name").value).toBe("kecske");
  });

  it("leads back to the login page", async () => {
    await userEvent.click(screen.getByRole("link", { name: "Back to sign in" }));

    expect(screen.getByText("Login page")).toBeDefined();
  });
});
