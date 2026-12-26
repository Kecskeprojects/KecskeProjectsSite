import { cleanup, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Route } from "react-router-dom";
import { userEvent } from "vitest/browser";
import "../../src/css/index.css";
import ResetPassword from "../../src/pages/ResetPassword";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { renderAt } from "../common/Rendering";
import { answerEveryRequestWith, requests, sentRequests } from "../mocks/AxiosMock";

const secretKey = "0b1c2d3e-0000-4000-8000-000000000000";
const newSecretKey = "0f8fad5b-d9cb-469f-a165-70867728950e";

setUpFakeBackend();

afterEach(cleanup);

it("sets the new password, shows the new secret key once, and then leads to the login page", async () => {
  answerEveryRequestWith(200, { content: newSecretKey });
  renderAt(
    "/reset-password",
    <>
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/login" element={<p>Login page</p>} />
    </>,
  );

  await userEvent.type(screen.getByLabelText("User name"), "kecske");
  await userEvent.type(screen.getByLabelText("Secret key"), secretKey);
  await userEvent.type(screen.getByLabelText("New password"), "battery staple");
  await userEvent.click(screen.getByRole("button", { name: "Set the new password" }));

  await screen.findByRole("dialog", { name: "New secret key" });
  expect(screen.getByText(newSecretKey)).toBeDefined();
  expect(sentRequests()).toEqual([["put", `${backendUrl}/Account/ResetPassword`]]);
  expect(Object.fromEntries(requests[0].data as FormData)).toEqual({ username: "kecske", secretKey, password: "battery staple" });

  await userEvent.click(screen.getByRole("button", { name: "Close" }));

  await screen.findByText("Login page");
});
