import { cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Route } from "react-router-dom";
import { userEvent } from "vitest/browser";
import "../../src/css/index.css";
import RegistrationStatusEnum from "../../src/enum/RegistrationStatusEnum";
import UserAccounts from "../../src/pages/UserAccounts";
import LogTools from "../../src/tools/LogTools";
import { answerAccounts, userAccount } from "../common/Accounts";
import { dialogButtonNames, pressAndConfirm, switchRole } from "../common/Dialogs";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { catchNotifications } from "../common/Notifications";
import { loggedInUser, renderAt } from "../common/Rendering";
import { answer, answerEveryRequestWith, requests, sentRequests } from "../mocks/AxiosMock";

setUpFakeBackend();

beforeEach(() => {
  catchNotifications();
  answer(answerAccounts(
    [
      userAccount(3, "zoli", RegistrationStatusEnum.Waiting, [], { registrationIpAddress: "203.0.113.7" }),
      userAccount(2, "anna", RegistrationStatusEnum.Approved, ["Family"]),
      userAccount(5, "laci", RegistrationStatusEnum.Rejected),
    ],
    ["Admin", "Family", "Friends"],
  ));
});

afterEach(cleanup);

function openPage(address = "/user-accounts"): void {
  renderAt(address, <Route path="/user-accounts" element={<UserAccounts />} />, loggedInUser("Admin"));
}

async function openAccount(name: string): Promise<void> {
  openPage();
  await userEvent.click(await screen.findByRole("link", { name: new RegExp(name) }));
  await screen.findByRole("dialog", { name });
}

// The status and the roles of each change that was sent
function sentChanges(): Array<[string | undefined, FormDataEntryValue | null, Array<FormDataEntryValue>]> {
  return requests
    .filter((request) => request.method === "put")
    .map(({ url, data }) => [url, (data as FormData).get("registrationStatus"), (data as FormData).getAll("roles")]);
}

// The backend puts the waiting ones first
it("lists the accounts in the backend's order, each with its roles or why it can't log in", async () => {
  answer(answerAccounts([
    userAccount(3, "zoli", RegistrationStatusEnum.Waiting),
    userAccount(1, "kecske", RegistrationStatusEnum.Approved, ["Admin", "Family"]),
    userAccount(4, "laci", RegistrationStatusEnum.Approved),
    userAccount(2, "anna", RegistrationStatusEnum.Rejected, ["Family"]),
  ]));
  openPage();

  const names = await screen.findAllByRole("heading", { level: 2 });
  expect(names.map((name) => [name.textContent, name.nextElementSibling?.textContent])).toEqual([
    ["zoli", "Waiting for approval · registered 2 Jan 2026"],
    ["kecske", "Admin · Family"],
    ["laci", "No roles"],
    ["anna", "Rejected · registered 2 Jan 2026"],
  ]);
  // An admin's account is changed only in the database
  expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual([
    expect.stringContaining("zoli"),
    expect.stringContaining("laci"),
    expect.stringContaining("anna"),
  ]);
});

describe("the dialog of an account", () => {
  it("shows a waiting account's details, and approves it with the chosen roles", async () => {
    await openAccount("zoli");
    expect(screen.getByText("203.0.113.7")).toBeDefined();
    expect(screen.getByText("Never")).toBeDefined();
    expect(dialogButtonNames()).toEqual(["Close", "Approve", "New secret key", "Reject", "Reject and block"]);

    await switchRole("Family");
    await switchRole("Friends");
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(sentChanges()).toEqual([[`${backendUrl}/Account/UpdateAccount/3`, "1", ["Family", "Friends"]]]);
    expect(LogTools.setSuccessNotification).toHaveBeenCalledWith("The account has been saved.");
    expect(requests.filter((request) => request.url?.endsWith("/GetUsers"))).toHaveLength(2);
    expect(screen.getByTestId("location").textContent).toBe("/user-accounts");
  });

  it("starts with an approved account's roles, without Admin to choose, and saves the changed ones", async () => {
    await openAccount("anna");
    expect(screen.getAllByRole<HTMLInputElement>("checkbox").map((role) => [role.name, role.checked])).toEqual([
      ["Family", true],
      ["Friends", false],
    ]);
    expect(dialogButtonNames()).toEqual(["Close", "Save the roles", "New secret key", "Reject"]);

    await switchRole("Family");
    await switchRole("Friends");
    await userEvent.click(screen.getByRole("button", { name: "Save the roles" }));

    await waitFor(() => expect(sentChanges()).toEqual([[`${backendUrl}/Account/UpdateAccount/2`, "1", ["Friends"]]]));
  });

  it("rejects an account, which keeps its roles", async () => {
    await openAccount("anna");
    await switchRole("Friends");

    await userEvent.click(screen.getByRole("button", { name: "Reject" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(sentChanges()).toEqual([[`${backendUrl}/Account/UpdateAccount/2`, "2", ["Family"]]]);
  });

  it("blocks the address an account was registered from, then rejects it", async () => {
    await openAccount("zoli");

    await pressAndConfirm("Reject and block");

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(sentRequests().filter(([method]) => method !== "get")).toEqual([
      ["post", `${backendUrl}/Security/AddToServerBlocklist?address=203.0.113.7&rejectedAccountId=3`],
      ["put", `${backendUrl}/Account/UpdateAccount/3`],
    ]);
    expect(sentChanges()).toEqual([[`${backendUrl}/Account/UpdateAccount/3`, "2", []]]);
  });

  it("asks before it blocks, and goes back to the account without a yes", async () => {
    await openAccount("zoli");

    for (const answerNo of [
      () => userEvent.click(screen.getByRole("button", { name: "Cancel" })),
      () => userEvent.keyboard("{Escape}"),
    ]) {
      await userEvent.click(screen.getByRole("button", { name: "Reject and block" }));
      const question = await screen.findByRole("dialog", { name: "Reject and block?" });
      expect(question.textContent).toContain("After this, zoli can't log in, and nobody at 203.0.113.7 can reach the server.");
      // So the Enter key doesn't say yes
      expect(document.activeElement?.getAttribute("aria-label")).toBe("Close");

      await answerNo();

      await waitFor(() => expect(screen.getAllByRole("dialog")).toEqual([screen.getByRole("dialog", { name: "zoli" })]));
    }
    expect(requests.filter(({ method }) => method !== "get")).toEqual([]);
  });

  it("leaves the account as it was when its address can't be blocked", async () => {
    await openAccount("zoli");
    answerEveryRequestWith(400, { error: "This is your own address. Blocking it would lock you out." });

    await pressAndConfirm("Reject and block");

    await waitFor(() => expect(LogTools.setErrorNotification).toHaveBeenCalledOnce());
    expect(screen.getByRole("dialog", { name: "zoli" })).toBeDefined();
    expect(sentChanges()).toEqual([]);
  });

  it("shows a new secret key in place of the account, and changes nothing else", async () => {
    await openAccount("anna");
    const answerAccount = answerAccounts([userAccount(2, "anna", RegistrationStatusEnum.Approved)]);
    answer((request) =>
      request.method === "put"
        ? { status: 200, data: { content: "0f8fad5b-d9cb-469f-a165-70867728950e" } }
        : answerAccount(request),
    );

    await pressAndConfirm("New secret key");

    await screen.findByRole("dialog", { name: "New secret key" });
    expect(screen.getByText("0f8fad5b-d9cb-469f-a165-70867728950e")).toBeDefined();
    expect(screen.queryByRole("dialog", { name: "anna" })).toBeNull();
    expect(sentRequests().filter(([method]) => method !== "get")).toEqual([
      ["put", `${backendUrl}/Account/GenerateNewSecretKey/2`],
    ]);

    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByTestId("location").textContent).toBe("/user-accounts");
  });

  // The key that opens an account must not change it
  it("starts on Close, and approves with the Enter key on a role", async () => {
    openPage();
    (await screen.findByRole("link", { name: /zoli/ })).focus();
    await userEvent.keyboard("{Enter}");
    await screen.findByRole("dialog", { name: "zoli" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close" }));
    expect(sentChanges()).toEqual([]);

    await userEvent.keyboard("{Tab} {Enter}");

    await waitFor(() => expect(sentChanges()).toEqual([[`${backendUrl}/Account/UpdateAccount/3`, "1", ["Family"]]]));
  });

  // Such as an account that was made an admin in the meantime
  it("stays open with the chosen roles when the change is refused", async () => {
    await openAccount("laci");
    expect(dialogButtonNames()).toEqual(["Close", "Approve", "New secret key"]);
    answerEveryRequestWith(400, { error: "An admin's account can't be made or changed here." });

    await switchRole("Friends");
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));

    await waitFor(() => expect(LogTools.setErrorNotification).toHaveBeenCalledOnce());
    expect(screen.getByLabelText<HTMLInputElement>("Friends").checked).toBe(true);
    expect(requests).toHaveLength(1);
  });

  it("opens by its address, and closes to the list", async () => {
    openPage("/user-accounts?account=2");
    await screen.findByRole("dialog", { name: "anna" });

    await userEvent.click(screen.getByRole("button", { name: "Close" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByTestId("location").textContent).toBe("/user-accounts");
  });
});
