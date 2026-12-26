import { cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Route } from "react-router-dom";
import { userEvent } from "vitest/browser";
import "../../src/css/index.css";
import Profile from "../../src/pages/Profile";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { loggedInUser, renderAt } from "../common/Rendering";
import { answerEveryRequestWith, requests, sentRequests } from "../mocks/AxiosMock";

const secretKey = "0f8fad5b-d9cb-469f-a165-70867728950e";

setUpFakeBackend();

afterEach(cleanup);

// The form that changes the password, above it, has a field of this name too
function currentPassword(): HTMLInputElement {
  return screen.getAllByLabelText<HTMLInputElement>("Current password")[1];
}

it("shows a new secret key once, with a button that copies it, and empties the field", async () => {
  const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  answerEveryRequestWith(200, { content: secretKey });
  renderAt("/profile", <Route path="/profile" element={<Profile />} />, loggedInUser());

  await userEvent.type(currentPassword(), "correct horse");
  await userEvent.click(screen.getByRole("button", { name: "Make a new key" }));

  await screen.findByRole("dialog", { name: "New secret key" });
  expect(screen.getByText(secretKey)).toBeDefined();
  expect(sentRequests()).toEqual([["put", `${backendUrl}/Account/GenerateOwnSecretKey`]]);
  expect(Object.fromEntries(requests[0].data as FormData)).toEqual({ currentPasswordForSecretKey: "correct horse" });

  await userEvent.click(screen.getByRole("button", { name: "Copy" }));
  expect(writeText).toHaveBeenCalledWith(secretKey);
  await userEvent.click(screen.getByRole("button", { name: "Close" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(screen.queryByText(secretKey)).toBeNull();
  expect(currentPassword().value).toBe("");
});
