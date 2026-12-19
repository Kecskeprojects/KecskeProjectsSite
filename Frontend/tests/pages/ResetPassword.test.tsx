// @vitest-environment jsdom
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Route } from "react-router-dom";
import ResetPassword from "../../src/pages/ResetPassword";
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
    "/reset-password",
    <>
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/login" element={<p>Login page</p>} />
    </>,
  );
});
afterEach(cleanup);

async function resetPassword(): Promise<void> {
  await userEvent.type(screen.getByLabelText("User name"), "kecske");
  await userEvent.type(screen.getByLabelText("Secret key"), secretKey);
  await userEvent.type(screen.getByLabelText("New password"), "battery staple");
  await userEvent.click(screen.getByRole("button", { name: "Set the new password" }));
}

describe("ResetPassword", () => {
  it("sets the new password, says so, and goes to the login page", async () => {
    answerEveryRequestWith(200, { message: "Your password has been reset!" });

    await resetPassword();

    expect(await screen.findByText("Login page")).toBeDefined();
    expect(LogTools.setSuccessNotification).toHaveBeenCalledWith("Your password has been reset!");
    expect(requests[0].url).toBe(`${backendUrl}/Account/ResetPassword`);
    const form = requests[0].data as FormData;
    expect([...form.entries()]).toEqual([
      ["username", "kecske"],
      ["secretKey", secretKey],
      ["password", "battery staple"],
    ]);
  });

  it("stays on the page when the key is wrong", async () => {
    answerEveryRequestWith(400, { error: "Key is incorrect." });

    await resetPassword();

    await waitFor(() => expect(LogTools.setErrorNotification).toHaveBeenCalledWith("Key is incorrect."));
    expect(screen.getByTestId("location").textContent).toBe("/reset-password");
  });
});
