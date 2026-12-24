// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Route } from "react-router-dom";
import RegistrationStatusEnum from "../../src/enum/RegistrationStatusEnum";
import UserAccounts from "../../src/pages/UserAccounts";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { loggedInUser, renderAt } from "../common/Rendering";
import { answerEveryRequestWith, requests } from "../mocks/AxiosMock";
import { setUpFakeIntersections } from "../mocks/IntersectionMock";

setUpFakeBackend();
setUpFakeIntersections();

afterEach(cleanup);

// The backend puts the waiting ones first
it("lists the accounts in the backend's order, each with its roles or why it can't log in", async () => {
  answerEveryRequestWith(200, {
    content: [
      userAccount(3, "zoli", RegistrationStatusEnum.Waiting),
      userAccount(1, "kecske", RegistrationStatusEnum.Approved, "Admin", "Family"),
      userAccount(4, "laci", RegistrationStatusEnum.Approved),
      userAccount(2, "anna", RegistrationStatusEnum.Rejected, "Family"),
    ],
  });
  renderAt("/user-accounts", <Route path="/user-accounts" element={<UserAccounts />} />, loggedInUser("Admin"));

  const names = await screen.findAllByRole("heading", { level: 3 });
  expect(names.map((name) => [name.textContent, name.nextElementSibling?.textContent])).toEqual([
    ["zoli", "Waiting for approval · registered 2 Jan 2026"],
    ["kecske", "Admin · Family"],
    ["laci", "No roles"],
    ["anna", "Rejected · registered 2 Jan 2026"],
  ]);
  expect(requests.map((request) => request.url)).toEqual([`${backendUrl}/Account/GetUsers`]);
});

function userAccount(accountId: number, userName: string, registrationStatus: number, ...roles: Array<string>) {
  return { accountId, userName, registrationStatus, createdOnUtc: "2026-01-02T12:00:00Z", roles };
}
