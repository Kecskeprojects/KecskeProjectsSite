// @vitest-environment jsdom
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Route } from "react-router-dom";
import Profile from "../../src/pages/Profile";
import LogTools from "../../src/tools/LogTools";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { catchNotifications } from "../common/Notifications";
import { loggedInUser, renderAt } from "../common/Rendering";
import { answerEveryRequestWith, requests } from "../mocks/AxiosMock";

setUpFakeBackend();

beforeEach(() => {
  catchNotifications();
  renderAt("/profile", <Route path="/profile" element={<Profile />} />, loggedInUser("Admin", "Family"));
});

afterEach(cleanup);

async function changePassword(): Promise<void> {
  await userEvent.type(currentPassword(), "correct horse");
  await userEvent.type(screen.getByLabelText("New password"), "new password");
  await userEvent.click(screen.getByRole("button", { name: "Change the password" }));
}

function typedPasswords(): Array<string> {
  return [currentPassword().value, screen.getByLabelText<HTMLInputElement>("New password").value];
}

// The form for a new secret key, below it, has a field of this name too
function currentPassword(): HTMLInputElement {
  return screen.getAllByLabelText<HTMLInputElement>("Current password")[0];
}

describe("Profile", () => {
  it("shows the account's name and roles", () => {
    expect(screen.getByRole("heading", { name: "kecske" })).toBeDefined();
    expect(screen.getByText("Admin · Family")).toBeDefined();
  });

  it("changes the password, says so and empties the fields", async () => {
    answerEveryRequestWith(200, { message: "Your password has been changed!" });

    await changePassword();

    await waitFor(() => expect(typedPasswords()).toEqual(["", ""]));
    expect(requests.map(({ method, url }) => [method, url])).toEqual([["put", `${backendUrl}/Account/ChangePassword`]]);
    expect(Object.fromEntries(requests[0].data as FormData)).toEqual({ currentPasswordForChange: "correct horse", newPassword: "new password" });
    expect(LogTools.setSuccessNotification).toHaveBeenCalledWith("Your password has been changed!");
  });

  it("keeps the typed passwords when the current one is wrong", async () => {
    answerEveryRequestWith(400, { error: "Your current password is incorrect." });

    await changePassword();

    await waitFor(() => expect(LogTools.setErrorNotification).toHaveBeenCalledWith("Your current password is incorrect."));
    expect(typedPasswords()).toEqual(["correct horse", "new password"]);
  });
});
