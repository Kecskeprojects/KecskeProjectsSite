import { cleanup, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Route } from "react-router-dom";
import { userEvent } from "vitest/browser";
import "../../src/css/index.css";
import Register from "../../src/pages/Register";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { renderAt } from "../common/Rendering";
import { answerEveryRequestWith, requests, sentRequests } from "../mocks/AxiosMock";

const secretKey = "0b1c2d3e-0000-4000-8000-000000000000";

setUpFakeBackend();

afterEach(cleanup);

it("shows the new account's secret key once, and then leads to the login page", async () => {
  answerEveryRequestWith(200, { content: secretKey });
  renderAt(
    "/register",
    <>
      <Route path="/register" element={<Register />} />
      <Route path="/login" element={<p>Login page</p>} />
    </>,
  );

  await userEvent.type(screen.getByLabelText("User name"), "kecske");
  await userEvent.type(screen.getByLabelText("Password"), "correct horse");
  await userEvent.type(screen.getByLabelText("Registration code"), "battery staple");
  await userEvent.click(screen.getByRole("button", { name: "Create account" }));

  await screen.findByRole("dialog", { name: "New secret key" });
  expect(screen.getByText(secretKey)).toBeDefined();
  expect(sentRequests()).toEqual([["post", `${backendUrl}/Account/Register`]]);
  expect(Object.fromEntries(requests[0].data as FormData)).toEqual({
    username: "kecske",
    password: "correct horse",
    registrationCode: "battery staple",
  });

  await userEvent.click(screen.getByRole("button", { name: "Close" }));

  await screen.findByText("Login page");
});
