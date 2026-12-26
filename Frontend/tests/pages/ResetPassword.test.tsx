// @vitest-environment jsdom
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Route } from "react-router-dom";
import ResetPassword from "../../src/pages/ResetPassword";
import LogTools from "../../src/tools/LogTools";
import { setUpFakeBackend } from "../common/FakeBackend";
import { catchNotifications } from "../common/Notifications";
import { renderAt } from "../common/Rendering";
import { answerEveryRequestWith } from "../mocks/AxiosMock";

setUpFakeBackend();
beforeEach(() => {
  catchNotifications();
  renderAt(
    "/reset-password",
    <>
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/login" element={<p>Login page</p>} />
    </>,
  );
});
afterEach(cleanup);

// The new key is in a dialog: ResetPassword.browser.test.tsx
describe("ResetPassword", () => {
  it("stays on the page when the name or the key is wrong", async () => {
    answerEveryRequestWith(400, { error: "Username or key incorrect!" });

    await userEvent.type(screen.getByLabelText("User name"), "kecske");
    await userEvent.type(screen.getByLabelText("Secret key"), "0b1c2d3e-0000-4000-8000-000000000000");
    await userEvent.type(screen.getByLabelText("New password"), "battery staple");
    await userEvent.click(screen.getByRole("button", { name: "Set the new password" }));

    await waitFor(() => expect(LogTools.setErrorNotification).toHaveBeenCalledWith("Username or key incorrect!"));
    expect(screen.getByTestId("location").textContent).toBe("/reset-password");
  });
});
